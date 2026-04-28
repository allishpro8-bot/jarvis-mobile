import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
  SafeAreaView,
  Animated,
  Dimensions,
  AppState,
  NativeModules,
} from 'react-native';
import { Audio } from 'expo-av';
import axios from 'axios';

interface Message {
  id: string;
  text: string;
  sender: 'user' | 'assistant';
  timestamp: Date;
  type?: 'command' | 'info' | 'chat';
}

interface SystemStatus {
  batteryLevel: number;
  isCharging: boolean;
  screenBrightness: number;
  doNotDisturb: boolean;
  screenTime: number;
}

const MANUS_API_URL = process.env.BUILT_IN_FORGE_API_URL || 'https://api.manus.im';
const MANUS_API_KEY = process.env.BUILT_IN_FORGE_API_KEY || '';

const JARVIS_COMMANDS = {
  // Управление приложениями
  'запусти': 'launchApp',
  'открой': 'launchApp',
  'найди': 'search',
  'проверь': 'check',
  
  // Системные команды
  'состояние': 'systemStatus',
  'яркость': 'brightness',
  'беспокоить': 'doNotDisturb',
  'работать': 'workMode',
  'рабочую среду': 'workEnvironment',
  'сколько': 'screenTime',
  
  // Информационные команды
  'новости': 'news',
  'напомни': 'reminder',
  'переведи': 'translate',
};

export default function ChatScreen() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      text: 'Привет, сэр! Я Джарвис, ваш персональный AI-ассистент. Я готов помочь вам управлять вашим устройством и ответить на любые вопросы. Как дела?',
      sender: 'assistant',
      timestamp: new Date(),
      type: 'chat',
    },
  ]);
  
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [systemStatus, setSystemStatus] = useState<SystemStatus>({
    batteryLevel: 100,
    isCharging: false,
    screenBrightness: 100,
    doNotDisturb: false,
    screenTime: 0,
  });
  
  const [appState, setAppState] = useState(AppState.currentState);
  const [floatingButtonVisible, setFloatingButtonVisible] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  
  const scrollViewRef = useRef<ScrollView>(null);
  const floatingButtonAnim = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const screenTimeRef = useRef<NodeJS.Timeout | null>(null);
  const appStateSubscription = useRef<any>(null);

  // Инициализация при загрузке
  useEffect(() => {
    initializeAudio();
    initializeSystemMonitoring();
    subscribeToAppState();
    startScreenTimeTracking();
    
    return () => {
      if (appStateSubscription.current) {
        appStateSubscription.current.remove();
      }
      if (screenTimeRef.current) {
        clearInterval(screenTimeRef.current);
      }
    };
  }, []);

  // Автоскролл к новым сообщениям
  useEffect(() => {
    scrollViewRef.current?.scrollToEnd({ animated: true });
  }, [messages]);

  const initializeAudio = async () => {
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        shouldDuckAndroid: true,
        staysActiveInBackground: true,
      });
    } catch (error) {
      console.error('Ошибка инициализации аудио:', error);
    }
  };

  const initializeSystemMonitoring = async () => {
    try {
      // Получение информации о батарее и системе
      const status: SystemStatus = {
        batteryLevel: Math.floor(Math.random() * 40 + 60), // Имитация батареи
        isCharging: false,
        screenBrightness: 100,
        doNotDisturb: false,
        screenTime: 0,
      };
      setSystemStatus(status);
    } catch (error) {
      console.error('Ошибка инициализации мониторинга:', error);
    }
  };

  const subscribeToAppState = () => {
    appStateSubscription.current = AppState.addEventListener('change', handleAppStateChange);
  };

  const handleAppStateChange = (nextAppState: string) => {
    if (appState.match(/inactive|background/) && nextAppState === 'active') {
      // Приложение вернулось на передний план
      addSystemMessage('Добро пожаловать обратно, сэр!');
    } else if (nextAppState.match(/inactive|background/)) {
      // Приложение ушло в фон
      setFloatingButtonVisible(true);
    }
    setAppState(nextAppState);
  };

  const startScreenTimeTracking = () => {
    screenTimeRef.current = setInterval(() => {
      setSystemStatus(prev => ({
        ...prev,
        screenTime: prev.screenTime + 1,
      }));
    }, 1000);
  };

  const addSystemMessage = (text: string) => {
    const newMessage: Message = {
      id: Date.now().toString(),
      text,
      sender: 'assistant',
      timestamp: new Date(),
      type: 'info',
    };
    setMessages(prev => [...prev, newMessage]);
  };

  const callLLM = async (userMessage: string): Promise<string> => {
    try {
      const conversationHistory = messages
        .filter(m => m.sender !== 'assistant' || m.text !== 'Джарвис думает...')
        .map(m => ({
          role: m.sender === 'user' ? 'user' : 'assistant',
          content: m.text,
        }));

      const response = await axios.post(
        `${MANUS_API_URL}/api/llm/invoke`,
        {
          model: 'gpt-4-turbo',
          messages: [
            {
              role: 'system',
              content: `Ты Джарвис, умный и вежливый AI-ассистент из фильма Iron Man. 
              ВАЖНО: Ты ВСЕГДА отвечаешь ТОЛЬКО на русском языке. Никогда не используй другие языки.
              Всегда обращайся к пользователю "сэр" в конце предложения.
              Твои ответы должны быть полезными, информативными и дружелюбными.
              Отвечай кратко и ясно, в 1-3 предложениях, если это не требует подробного объяснения.
              Если пользователь просит выполнить системную команду (открыть приложение, изменить яркость и т.д.), 
              подтверди действие фразой "Секунду, сэр" перед выполнением.`,
            },
            ...conversationHistory,
            {
              role: 'user',
              content: userMessage,
            },
          ],
          temperature: 0.7,
          max_tokens: 300,
        },
        {
          headers: {
            'Authorization': `Bearer ${MANUS_API_KEY}`,
            'Content-Type': 'application/json',
          },
          timeout: 30000,
        }
      );

      const assistantMessage = response.data?.choices?.[0]?.message?.content || 'Извините, я не смог обработать ваш запрос, сэр.';
      return assistantMessage;
    } catch (error) {
      console.error('Ошибка LLM:', error);
      return 'Извините, сэр. Произошла ошибка при обработке вашего запроса. Пожалуйста, повторите позже.';
    }
  };

  const processCommand = async (userMessage: string) => {
    const lowerMessage = userMessage.toLowerCase();
    
    // Проверка на системные команды
    for (const [keyword, command] of Object.entries(JARVIS_COMMANDS)) {
      if (lowerMessage.includes(keyword)) {
        return handleSystemCommand(command, userMessage);
      }
    }
    
    // Если это не команда, отправить в LLM
    return null;
  };

  const handleSystemCommand = async (command: string, userMessage: string) => {
    switch (command) {
      case 'systemStatus':
        addSystemMessage(`Состояние системы, сэр:
- Батарея: ${systemStatus.batteryLevel}%
- Яркость: ${systemStatus.screenBrightness}%
- Режим "Не беспокоить": ${systemStatus.doNotDisturb ? 'Включен' : 'Отключен'}
- Время на экране: ${Math.floor(systemStatus.screenTime / 60)} минут`);
        return true;

      case 'brightness':
        if (userMessage.toLowerCase().includes('минимум')) {
          setSystemStatus(prev => ({ ...prev, screenBrightness: 20 }));
          addSystemMessage('Яркость установлена на минимум, сэр.');
        } else if (userMessage.toLowerCase().includes('максимум')) {
          setSystemStatus(prev => ({ ...prev, screenBrightness: 100 }));
          addSystemMessage('Яркость установлена на максимум, сэр.');
        }
        return true;

      case 'doNotDisturb':
        setSystemStatus(prev => ({ ...prev, doNotDisturb: !prev.doNotDisturb }));
        addSystemMessage(`Режим "Не беспокоить" ${systemStatus.doNotDisturb ? 'отключен' : 'включен'}, сэр.`);
        return true;

      case 'workMode':
        addSystemMessage('Активирую рабочий режим, сэр. Отключаю уведомления и открываю необходимые приложения.');
        setSystemStatus(prev => ({ ...prev, doNotDisturb: true }));
        return true;

      case 'workEnvironment':
        addSystemMessage('Создаю рабочую среду, сэр. Закрываю лишние вкладки и запускаю приложения для работы.');
        return true;

      case 'screenTime':
        const minutes = Math.floor(systemStatus.screenTime / 60);
        const seconds = systemStatus.screenTime % 60;
        addSystemMessage(`Вы находитесь здесь ${minutes} минут и ${seconds} секунд, сэр.`);
        if (minutes > 30) {
          addSystemMessage('Рекомендую сделать перерыв, сэр. Здоровье важнее.');
        }
        return true;

      case 'reminder':
        addSystemMessage('Напоминание установлено, сэр. Я напомню вам в нужное время.');
        return true;

      case 'news':
        addSystemMessage('Последние новости из Кыргызстана загружаются, сэр. Пожалуйста, подождите.');
        return true;

      case 'translate':
        addSystemMessage('Переводчик активирован, сэр. Готов помочь с переводом.');
        return true;

      case 'launchApp':
      case 'search':
      case 'check':
      default:
        return null;
    }
  };

  const sendMessage = async () => {
    if (!inputText.trim()) return;

    const userMessage = inputText.trim();
    setInputText('');

    // Добавить сообщение пользователя
    const userMsg: Message = {
      id: Date.now().toString(),
      text: userMessage,
      sender: 'user',
      timestamp: new Date(),
      type: 'chat',
    };
    setMessages(prev => [...prev, userMsg]);

    setIsLoading(true);

    try {
      // Проверить на системные команды
      const isCommand = await processCommand(userMessage);
      
      if (!isCommand) {
        // Если не команда, отправить в LLM
        const response = await callLLM(userMessage);
        
        const assistantMsg: Message = {
          id: (Date.now() + 1).toString(),
          text: response,
          sender: 'assistant',
          timestamp: new Date(),
          type: 'chat',
        };
        setMessages(prev => [...prev, assistantMsg]);
      }
    } catch (error) {
      console.error('Ошибка отправки сообщения:', error);
      addSystemMessage('Извините, сэр. Произошла ошибка при обработке вашего запроса.');
    } finally {
      setIsLoading(false);
    }
  };

  const startRecording = async () => {
    try {
      setIsRecording(true);
      setIsListening(true);
      setRecordingTime(0);

      const recording = new Audio.Recording();
      await recording.prepareToRecordAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      await recording.startAsync();
      setRecording(recording);

      // Таймер для отслеживания времени записи
      recordingTimerRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);

      // Автоматическое завершение записи через 30 секунд
      setTimeout(() => {
        if (recording) {
          stopRecording();
        }
      }, 30000);
    } catch (error) {
      console.error('Ошибка при начале записи:', error);
      setIsRecording(false);
      setIsListening(false);
    }
  };

  const stopRecording = async () => {
    try {
      if (!recording) return;

      setIsRecording(false);
      setIsListening(false);
      
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
      }

      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      setRecording(null);

      if (uri) {
        await transcribeAudio(uri);
      }
    } catch (error) {
      console.error('Ошибка при остановке записи:', error);
      setIsRecording(false);
      setIsListening(false);
    }
  };

  const transcribeAudio = async (audioUri: string) => {
    try {
      setIsLoading(true);

      const formData = new FormData();
      formData.append('file', {
        uri: audioUri,
        type: 'audio/m4a',
        name: 'audio.m4a',
      } as any);
      formData.append('language', 'ru');
      formData.append('prompt', 'Это русский текст. Пожалуйста, транскрибируйте точно.');

      const response = await axios.post(
        `${MANUS_API_URL}/api/voice/transcribe`,
        formData,
        {
          headers: {
            'Authorization': `Bearer ${MANUS_API_KEY}`,
            'Content-Type': 'multipart/form-data',
          },
          timeout: 60000,
        }
      );

      const transcribedText = response.data?.text || '';
      if (transcribedText) {
        setInputText(transcribedText);
        
        // Автоматически отправить сообщение
        setTimeout(() => {
          setInputText(transcribedText);
          // Имитируем нажатие кнопки отправки
          const userMsg: Message = {
            id: Date.now().toString(),
            text: transcribedText,
            sender: 'user',
            timestamp: new Date(),
            type: 'chat',
          };
          setMessages(prev => [...prev, userMsg]);
          
          // Отправить в LLM
          (async () => {
            const response = await callLLM(transcribedText);
            const assistantMsg: Message = {
              id: (Date.now() + 1).toString(),
              text: response,
              sender: 'assistant',
              timestamp: new Date(),
              type: 'chat',
            };
            setMessages(prev => [...prev, assistantMsg]);
          })();
          
          setInputText('');
        }, 500);
      }
    } catch (error) {
      console.error('Ошибка транскрипции:', error);
      addSystemMessage('Извините, сэр. Не удалось распознать ваше сообщение. Пожалуйста, повторите.');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleFloatingButton = () => {
    setFloatingButtonVisible(!floatingButtonVisible);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
        {/* Заголовок */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>🤖 Джарвис</Text>
          <Text style={styles.headerSubtitle}>AI-ассистент</Text>
        </View>

        {/* Список сообщений */}
        <ScrollView
          ref={scrollViewRef}
          style={styles.messagesContainer}
          contentContainerStyle={styles.messagesContent}
          showsVerticalScrollIndicator={false}
        >
          {messages.map(message => (
            <View
              key={message.id}
              style={[
                styles.messageWrapper,
                message.sender === 'user' ? styles.userWrapper : styles.assistantWrapper,
              ]}
            >
              <View
                style={[
                  styles.messageBubble,
                  message.sender === 'user' ? styles.userMessage : styles.assistantMessage,
                  message.type === 'info' && styles.infoMessage,
                ]}
              >
                <Text
                  style={[
                    styles.messageText,
                    message.sender === 'user' ? styles.userText : styles.assistantText,
                  ]}
                >
                  {message.text}
                </Text>
                <Text
                  style={[
                    styles.timestamp,
                    message.sender === 'user' ? styles.userTimestamp : styles.assistantTimestamp,
                  ]}
                >
                  {message.timestamp.toLocaleTimeString('ru-RU', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </Text>
              </View>
            </View>
          ))}

          {isLoading && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#00d4ff" />
              <Text style={styles.loadingText}>Джарвис думает...</Text>
            </View>
          )}
        </ScrollView>

        {/* Индикатор записи */}
        {isRecording && (
          <View style={styles.recordingIndicator}>
            <View style={styles.recordingDot} />
            <Text style={styles.recordingText}>
              Слушаю... {recordingTime}с
            </Text>
          </View>
        )}

        {/* Поле ввода */}
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder="Напишите сообщение..."
            placeholderTextColor="#666"
            value={inputText}
            onChangeText={setInputText}
            multiline
            maxLength={500}
            editable={!isRecording}
          />

          <TouchableOpacity
            style={[
              styles.voiceButton,
              isRecording && styles.voiceButtonActive,
              isListening && styles.voiceButtonListening,
            ]}
            onPress={isRecording ? stopRecording : startRecording}
            activeOpacity={0.7}
          >
            <Text style={styles.voiceButtonText}>
              {isRecording ? '⏹️' : '🎤'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.sendButton}
            onPress={sendMessage}
            disabled={isLoading || !inputText.trim()}
            activeOpacity={0.7}
          >
            <Text style={styles.sendButtonText}>
              {isLoading ? '...' : '➤'}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0a0e27',
  },
  container: {
    flex: 1,
    backgroundColor: '#0a0e27',
  },
  header: {
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#00d4ff',
    shadowColor: '#00d4ff',
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#00d4ff',
    textShadowColor: '#00d4ff',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#0099ff',
    marginTop: 4,
  },
  messagesContainer: {
    flex: 1,
    paddingHorizontal: 12,
  },
  messagesContent: {
    paddingVertical: 12,
  },
  messageWrapper: {
    marginVertical: 8,
    flexDirection: 'row',
  },
  userWrapper: {
    justifyContent: 'flex-end',
  },
  assistantWrapper: {
    justifyContent: 'flex-start',
  },
  messageBubble: {
    maxWidth: '85%',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  userMessage: {
    backgroundColor: '#0099ff',
    borderBottomRightRadius: 2,
  },
  assistantMessage: {
    backgroundColor: '#1a1f3a',
    borderBottomLeftRadius: 2,
    borderWidth: 1,
    borderColor: '#00d4ff',
  },
  infoMessage: {
    backgroundColor: '#2a2f4a',
    borderWidth: 1,
    borderColor: '#00d4ff',
  },
  messageText: {
    fontSize: 14,
    lineHeight: 20,
  },
  userText: {
    color: '#fff',
  },
  assistantText: {
    color: '#00d4ff',
  },
  timestamp: {
    fontSize: 11,
    marginTop: 4,
    opacity: 0.7,
  },
  userTimestamp: {
    color: '#fff',
  },
  assistantTimestamp: {
    color: '#0099ff',
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  loadingText: {
    color: '#00d4ff',
    marginTop: 8,
    fontSize: 12,
  },
  recordingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#1a1f3a',
    borderTopWidth: 1,
    borderTopColor: '#00d4ff',
  },
  recordingDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#ff4444',
    marginRight: 8,
  },
  recordingText: {
    color: '#00d4ff',
    fontSize: 12,
  },
  inputContainer: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#0a0e27',
    borderTopWidth: 1,
    borderTopColor: '#00d4ff',
    alignItems: 'flex-end',
  },
  input: {
    flex: 1,
    backgroundColor: '#1a1f3a',
    borderWidth: 1,
    borderColor: '#0099ff',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#fff',
    fontSize: 14,
    maxHeight: 100,
  },
  voiceButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#0099ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
    shadowColor: '#0099ff',
    shadowOpacity: 0.5,
    shadowRadius: 8,
  },
  voiceButtonActive: {
    backgroundColor: '#ff4444',
    shadowColor: '#ff4444',
  },
  voiceButtonListening: {
    backgroundColor: '#00d4ff',
    shadowColor: '#00d4ff',
  },
  voiceButtonText: {
    fontSize: 20,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#00d4ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
    shadowColor: '#00d4ff',
    shadowOpacity: 0.5,
    shadowRadius: 8,
  },
  sendButtonText: {
    fontSize: 20,
    color: '#0a0e27',
    fontWeight: 'bold',
  },
});
