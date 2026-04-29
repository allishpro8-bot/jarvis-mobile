import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  AppState,
  Alert,
  Platform,
} from 'react-native';
import { Audio } from 'expo-av';
import * as Speech from 'expo-speech';
import axios from 'axios';

const API_BASE_URL = 'https://api.manus.im';

interface Message {
  id: string;
  text: string;
  sender: 'user' | 'jarvis';
  timestamp: Date;
}

interface TaskSolution {
  subject: string;
  problem: string;
  solution: string;
  steps: string[];
}

export default function JarvisAssistant() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      text: 'Здравствуйте, сэр. Я Джарвис, ваш личный AI-ассистент. Я готов помочь вам с решением задач по алгебре, биологии, географии и химии. Просто скажите или напишите вашу задачу.',
      sender: 'jarvis',
      timestamp: new Date(),
    },
  ]);

  const [inputText, setInputText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [recordingUri, setRecordingUri] = useState<string | null>(null);
  const [appState, setAppState] = useState(AppState.currentState);
  const scrollViewRef = useRef<ScrollView>(null);
  const recordingRef = useRef<Audio.Recording | null>(null);
  const soundRef = useRef<Audio.Sound | null>(null);

  // Инициализация Audio
  useEffect(() => {
    (async () => {
      try {
        await Audio.requestPermissionsAsync();
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: true,
          playsInSilentModeIOS: true,
          shouldDuckAndroid: true,
          playThroughEarpiece: false,
          staysActiveInBackground: true,
        });
      } catch (error) {
        console.error('Audio initialization error:', error);
      }
    })();
  }, []);

  // Фоновая работа - продолжает работать даже при свернутом приложении
  useEffect(() => {
    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => {
      subscription.remove();
    };
  }, []);

  const handleAppStateChange = (state: string) => {
    setAppState(state);
    if (state === 'background') {
      // Приложение свернуто - продолжаем работу в фоне
      console.log('Приложение в фоне. Джарвис продолжает работать...');
      addSystemMessage('Я продолжу работать в фоне, сэр. Вы можете вернуться позже.');
    } else if (state === 'active') {
      // Приложение активно
      console.log('Приложение активно.');
    }
  };

  const addSystemMessage = (text: string) => {
    const message: Message = {
      id: Date.now().toString(),
      text,
      sender: 'jarvis',
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, message]);
  };

  // Решение задач по различным предметам
  const solveMathProblem = async (problem: string): Promise<TaskSolution> => {
    try {
      const response = await axios.post(
        `${API_BASE_URL}/api/llm/invoke`,
        {
          messages: [
            {
              role: 'system',
              content: `Ты - эксперт по математике и алгебре. Решай задачи пошагово на русском языке. 
              Формат ответа:
              1. Понимание задачи
              2. Пошаговое решение
              3. Ответ
              Обращайся ко мне "сэр". ВСЕГДА отвечай ТОЛЬКО на русском языке.`,
            },
            {
              role: 'user',
              content: `Решите задачу по алгебре: ${problem}`,
            },
          ],
        },
        {
          headers: {
            'Authorization': `Bearer ${process.env.BUILT_IN_FORGE_API_KEY || ''}`,
            'Content-Type': 'application/json',
          },
          timeout: 30000,
        }
      );

      return {
        subject: 'Алгебра',
        problem,
        solution: response.data.choices[0]?.message?.content || 'Решение не найдено',
        steps: [],
      };
    } catch (error) {
      console.error('Math problem solving error:', error);
      return {
        subject: 'Алгебра',
        problem,
        solution: 'Извините, сэр. Не удалось решить задачу. Попробуйте позже.',
        steps: [],
      };
    }
  };

  const solveBiologyProblem = async (problem: string): Promise<TaskSolution> => {
    try {
      const response = await axios.post(
        `${API_BASE_URL}/api/llm/invoke`,
        {
          messages: [
            {
              role: 'system',
              content: `Ты - эксперт по биологии. Отвечай на вопросы по биологии подробно и понятно на русском языке.
              Обращайся ко мне "сэр". Структурируй ответ:
              1. Краткий ответ
              2. Подробное объяснение
              3. Примеры
              ВСЕГДА отвечай ТОЛЬКО на русском языке.`,
            },
            {
              role: 'user',
              content: `Ответьте на вопрос по биологии: ${problem}`,
            },
          ],
        },
        {
          headers: {
            'Authorization': `Bearer ${process.env.BUILT_IN_FORGE_API_KEY || ''}`,
            'Content-Type': 'application/json',
          },
          timeout: 30000,
        }
      );

      return {
        subject: 'Биология',
        problem,
        solution: response.data.choices[0]?.message?.content || 'Ответ не найден',
        steps: [],
      };
    } catch (error) {
      console.error('Biology problem solving error:', error);
      return {
        subject: 'Биология',
        problem,
        solution: 'Извините, сэр. Не удалось найти ответ. Попробуйте позже.',
        steps: [],
      };
    }
  };

  const solveGeographyProblem = async (problem: string): Promise<TaskSolution> => {
    try {
      const response = await axios.post(
        `${API_BASE_URL}/api/llm/invoke`,
        {
          messages: [
            {
              role: 'system',
              content: `Ты - эксперт по географии. Отвечай на вопросы по географии подробно на русском языке.
              Обращайся ко мне "сэр". Включай:
              1. Географические координаты (если применимо)
              2. Климатические характеристики
              3. Экономические данные
              4. Интересные факты
              ВСЕГДА отвечай ТОЛЬКО на русском языке.`,
            },
            {
              role: 'user',
              content: `Ответьте на вопрос по географии: ${problem}`,
            },
          ],
        },
        {
          headers: {
            'Authorization': `Bearer ${process.env.BUILT_IN_FORGE_API_KEY || ''}`,
            'Content-Type': 'application/json',
          },
          timeout: 30000,
        }
      );

      return {
        subject: 'География',
        problem,
        solution: response.data.choices[0]?.message?.content || 'Ответ не найден',
        steps: [],
      };
    } catch (error) {
      console.error('Geography problem solving error:', error);
      return {
        subject: 'География',
        problem,
        solution: 'Извините, сэр. Не удалось найти ответ. Попробуйте позже.',
        steps: [],
      };
    }
  };

  const solveChemistryProblem = async (problem: string): Promise<TaskSolution> => {
    try {
      const response = await axios.post(
        `${API_BASE_URL}/api/llm/invoke`,
        {
          messages: [
            {
              role: 'system',
              content: `Ты - эксперт по химии. Решай химические задачи и отвечай на вопросы подробно на русском языке.
              Обращайся ко мне "сэр". Включай:
              1. Химические формулы
              2. Уравнения реакций
              3. Молярные массы
              4. Пошаговое решение
              ВСЕГДА отвечай ТОЛЬКО на русском языке.`,
            },
            {
              role: 'user',
              content: `Решите задачу по химии: ${problem}`,
            },
          ],
        },
        {
          headers: {
            'Authorization': `Bearer ${process.env.BUILT_IN_FORGE_API_KEY || ''}`,
            'Content-Type': 'application/json',
          },
          timeout: 30000,
        }
      );

      return {
        subject: 'Химия',
        problem,
        solution: response.data.choices[0]?.message?.content || 'Решение не найдено',
        steps: [],
      };
    } catch (error) {
      console.error('Chemistry problem solving error:', error);
      return {
        subject: 'Химия',
        problem,
        solution: 'Извините, сэр. Не удалось решить задачу. Попробуйте позже.',
        steps: [],
      };
    }
  };

  // Определение предмета и решение задачи
  const solveTask = async (taskText: string): Promise<string> => {
    const lowerText = taskText.toLowerCase();

    let solution: TaskSolution;

    if (
      lowerText.includes('алгебра') ||
      lowerText.includes('уравнение') ||
      lowerText.includes('функция') ||
      lowerText.includes('график') ||
      lowerText.includes('x =') ||
      lowerText.includes('найти x') ||
      /\d+x/.test(lowerText)
    ) {
      solution = await solveMathProblem(taskText);
    } else if (
      lowerText.includes('биология') ||
      lowerText.includes('клетка') ||
      lowerText.includes('организм') ||
      lowerText.includes('ген') ||
      lowerText.includes('эволюция') ||
      lowerText.includes('белок') ||
      lowerText.includes('днк')
    ) {
      solution = await solveBiologyProblem(taskText);
    } else if (
      lowerText.includes('география') ||
      lowerText.includes('страна') ||
      lowerText.includes('город') ||
      lowerText.includes('материк') ||
      lowerText.includes('климат') ||
      lowerText.includes('координат')
    ) {
      solution = await solveGeographyProblem(taskText);
    } else if (
      lowerText.includes('химия') ||
      lowerText.includes('реакция') ||
      lowerText.includes('элемент') ||
      lowerText.includes('молекула') ||
      lowerText.includes('h2o') ||
      lowerText.includes('co2') ||
      lowerText.includes('атом')
    ) {
      solution = await solveChemistryProblem(taskText);
    } else {
      // Общий вопрос
      try {
        const response = await axios.post(
          `${API_BASE_URL}/api/llm/invoke`,
          {
            messages: [
              {
                role: 'system',
                content: `Ты - Джарвис, личный AI-ассистент. Ты помогаешь решать задачи по алгебре, биологии, географии и химии.
                Обращайся ко мне "сэр". Отвечай на русском языке. Будь вежлив, краток и помогай быть продуктивным.
                ВСЕГДА отвечай ТОЛЬКО на русском языке. Никогда не переходи на другие языки.`,
              },
              {
                role: 'user',
                content: taskText,
              },
            ],
          },
          {
            headers: {
              'Authorization': `Bearer ${process.env.BUILT_IN_FORGE_API_KEY || ''}`,
              'Content-Type': 'application/json',
            },
            timeout: 30000,
          }
        );

        return response.data.choices[0]?.message?.content || 'Извините, сэр. Не удалось обработать запрос.';
      } catch (error) {
        console.error('General query error:', error);
        return 'Извините, сэр. Возникла ошибка при обработке вашего запроса.';
      }
    }

    return solution.solution;
  };

  // Запуск голосовой записи
  const startRecording = async () => {
    try {
      setIsListening(true);
      const recording = new Audio.Recording();
      await recording.prepareToRecordAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      await recording.startAsync();
      recordingRef.current = recording;
    } catch (error) {
      console.error('Recording error:', error);
      setIsListening(false);
      Alert.alert('Ошибка', 'Не удалось начать запись');
    }
  };

  // Остановка голосовой записи и транскрипция
  const stopRecording = async () => {
    try {
      if (!recordingRef.current) return;

      await recordingRef.current.stopAndUnloadAsync();
      const uri = recordingRef.current.getURI();
      setRecordingUri(uri);
      recordingRef.current = null;
      setIsListening(false);

      if (uri) {
        // Отправка на транскрипцию
        const formData = new FormData();
        formData.append('file', {
          uri,
          type: 'audio/m4a',
          name: 'recording.m4a',
        } as any);

        setIsProcessing(true);

        try {
          const response = await axios.post(
            `${API_BASE_URL}/api/voice/transcribe`,
            formData,
            {
              headers: {
                'Authorization': `Bearer ${process.env.BUILT_IN_FORGE_API_KEY || ''}`,
                'Content-Type': 'multipart/form-data',
              },
              timeout: 30000,
            }
          );

          const transcribedText = response.data.text || '';
          if (transcribedText) {
            setInputText(transcribedText);
            // Автоматически отправляем транскрибированный текст
            await sendMessage(transcribedText);
          }
        } catch (error) {
          console.error('Transcription error:', error);
          Alert.alert('Ошибка', 'Не удалось транскрибировать аудио');
        } finally {
          setIsProcessing(false);
        }
      }
    } catch (error) {
      console.error('Stop recording error:', error);
      setIsListening(false);
    }
  };

  // Отправка сообщения
  const sendMessage = async (text?: string) => {
    const messageText = text || inputText.trim();
    if (!messageText) return;

    // Добавляем сообщение пользователя
    const userMessage: Message = {
      id: Date.now().toString(),
      text: messageText,
      sender: 'user',
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputText('');
    setIsProcessing(true);

    try {
      // Получаем ответ от Джарвиса
      const response = await solveTask(messageText);

      const jarvisMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: response,
        sender: 'jarvis',
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, jarvisMessage]);

      // Озвучиваем ответ
      try {
        await Speech.speak(response, {
          language: 'ru',
          pitch: 1.0,
          rate: 0.9,
        });
      } catch (speechError) {
        console.error('Speech error:', speechError);
      }
    } catch (error) {
      console.error('Send message error:', error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: 'Извините, сэр. Возникла ошибка при обработке вашего запроса.',
        sender: 'jarvis',
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsProcessing(false);
    }
  };

  // Прокрутка к последнему сообщению
  useEffect(() => {
    scrollViewRef.current?.scrollToEnd({ animated: true });
  }, [messages]);

  return (
    <View style={styles.container}>
      {/* Заголовок */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>🤖 ДЖАРВИС</Text>
        <Text style={styles.headerSubtitle}>AI-Ассистент</Text>
      </View>

      {/* История сообщений */}
      <ScrollView
        ref={scrollViewRef}
        style={styles.messagesContainer}
        showsVerticalScrollIndicator={false}
      >
        {messages.map((message) => (
          <View
            key={message.id}
            style={[
              styles.messageWrapper,
              message.sender === 'user' ? styles.userMessageWrapper : styles.jarvisMessageWrapper,
            ]}
          >
            <View
              style={[
                styles.messageBubble,
                message.sender === 'user' ? styles.userMessage : styles.jarvisMessage,
              ]}
            >
              <Text
                style={[
                  styles.messageText,
                  message.sender === 'user' ? styles.userMessageText : styles.jarvisMessageText,
                ]}
              >
                {message.text}
              </Text>
              <Text
                style={[
                  styles.messageTime,
                  message.sender === 'user' ? styles.userMessageTime : styles.jarvisMessageTime,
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
        {isProcessing && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#00d4ff" />
            <Text style={styles.loadingText}>Джарвис думает...</Text>
          </View>
        )}
      </ScrollView>

      {/* Поле ввода и кнопки */}
      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          placeholder="Напишите вашу задачу, сэр..."
          placeholderTextColor="#666"
          value={inputText}
          onChangeText={setInputText}
          multiline
          maxLength={500}
          editable={!isProcessing && !isListening}
        />

        <View style={styles.buttonContainer}>
          {/* Кнопка голоса */}
          <TouchableOpacity
            style={[
              styles.voiceButton,
              isListening && styles.voiceButtonActive,
              isProcessing && styles.buttonDisabled,
            ]}
            onPress={isListening ? stopRecording : startRecording}
            disabled={isProcessing}
          >
            <Text style={styles.voiceButtonText}>{isListening ? '⏹️' : '🎤'}</Text>
          </TouchableOpacity>

          {/* Кнопка отправки */}
          <TouchableOpacity
            style={[styles.sendButton, isProcessing && styles.buttonDisabled]}
            onPress={() => sendMessage()}
            disabled={isProcessing || !inputText.trim()}
          >
            <Text style={styles.sendButtonText}>📤 Отправить</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Статус фоновой работы */}
      <View style={styles.statusBar}>
        <Text style={styles.statusText}>
          {appState === 'background' ? '🔄 Фоновая работа' : '✅ Активно'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0e27',
  },
  header: {
    backgroundColor: '#0f1535',
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
    borderBottomWidth: 2,
    borderBottomColor: '#00d4ff',
    shadowColor: '#00d4ff',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#00d4ff',
    textShadowColor: '#00d4ff',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#0099ff',
    marginTop: 5,
  },
  messagesContainer: {
    flex: 1,
    paddingHorizontal: 15,
    paddingVertical: 15,
  },
  messageWrapper: {
    marginVertical: 8,
    flexDirection: 'row',
  },
  userMessageWrapper: {
    justifyContent: 'flex-end',
  },
  jarvisMessageWrapper: {
    justifyContent: 'flex-start',
  },
  messageBubble: {
    maxWidth: '85%',
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: 15,
  },
  userMessage: {
    backgroundColor: '#0099ff',
    borderBottomRightRadius: 0,
  },
  jarvisMessage: {
    backgroundColor: '#1a2850',
    borderBottomLeftRadius: 0,
    borderWidth: 1,
    borderColor: '#00d4ff',
    shadowColor: '#00d4ff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 5,
  },
  messageText: {
    fontSize: 15,
    lineHeight: 20,
  },
  userMessageText: {
    color: '#ffffff',
  },
  jarvisMessageText: {
    color: '#00d4ff',
  },
  messageTime: {
    fontSize: 12,
    marginTop: 5,
  },
  userMessageTime: {
    color: '#e0e0e0',
  },
  jarvisMessageTime: {
    color: '#0099ff',
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  loadingText: {
    color: '#00d4ff',
    marginTop: 10,
    fontSize: 14,
  },
  inputContainer: {
    backgroundColor: '#0f1535',
    paddingHorizontal: 15,
    paddingVertical: 15,
    borderTopWidth: 2,
    borderTopColor: '#00d4ff',
  },
  input: {
    backgroundColor: '#1a2850',
    color: '#ffffff',
    borderRadius: 10,
    paddingHorizontal: 15,
    paddingVertical: 12,
    marginBottom: 10,
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#0099ff',
    maxHeight: 100,
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 10,
  },
  voiceButton: {
    flex: 1,
    backgroundColor: '#0099ff',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0099ff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 8,
  },
  voiceButtonActive: {
    backgroundColor: '#ff0000',
    shadowColor: '#ff0000',
  },
  voiceButtonText: {
    fontSize: 20,
  },
  sendButton: {
    flex: 1.5,
    backgroundColor: '#00d4ff',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#00d4ff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 8,
  },
  sendButtonText: {
    color: '#0a0e27',
    fontWeight: 'bold',
    fontSize: 15,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  statusBar: {
    backgroundColor: '#0f1535',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#00d4ff',
  },
  statusText: {
    color: '#00d4ff',
    fontSize: 12,
    textAlign: 'center',
  },
});
