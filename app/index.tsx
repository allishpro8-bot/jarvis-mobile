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
} from 'react-native';
import { Audio } from 'expo-av';
import axios from 'axios';

interface Message {
  id: string;
  text: string;
  sender: 'user' | 'assistant';
  timestamp: Date;
}

const MANUS_API_URL = process.env.BUILT_IN_FORGE_API_URL || 'https://api.manus.im';
const MANUS_API_KEY = process.env.BUILT_IN_FORGE_API_KEY || '';

export default function ChatScreen() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      text: 'Привет! Я Джарвис, ваш умный AI-ассистент. Как я могу вам помочь? Вы можете писать сообщения или использовать голосовой ввод.',
      sender: 'assistant',
      timestamp: new Date(),
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const scrollViewRef = useRef<ScrollView>(null);

  useEffect(() => {
    scrollViewRef.current?.scrollToEnd({ animated: true });
  }, [messages]);

  // Инициализация аудио при загрузке
  useEffect(() => {
    initializeAudio();
  }, []);

  const initializeAudio = async () => {
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        shouldDuckAndroid: true,
      });
    } catch (error) {
      console.error('Ошибка инициализации аудио:', error);
    }
  };

  const callLLM = async (userMessage: string): Promise<string> => {
    try {
      // Подготовка истории сообщений для контекста
      const conversationHistory = messages
        .filter((m) => m.sender !== 'assistant' || m.text !== 'Джарвис думает...')
        .map((m) => ({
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
              content: `Ты Джарвис, умный и вежливый AI-ассистент. 
              ВАЖНО: Ты ВСЕГДА отвечаешь ТОЛЬКО на русском языке. 
              Никогда не используй другие языки. 
              Твои ответы должны быть полезными, информативными и дружелюбными. 
              Отвечай кратко и ясно, в 1-3 предложениях, если это не требует подробного объяснения.`,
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

      const assistantText =
        response.data.choices?.[0]?.message?.content ||
        'Извините, я не смог обработать ваш запрос. Пожалуйста, попробуйте ещё раз.';

      return assistantText;
    } catch (error) {
      console.error('Ошибка при вызове LLM:', error);
      throw new Error('Не удалось получить ответ от ассистента. Проверьте подключение к интернету.');
    }
  };

  const sendMessage = async (text: string) => {
    if (!text.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      text: text.trim(),
      sender: 'user',
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputText('');
    setIsLoading(true);

    try {
      const assistantText = await callLLM(text.trim());

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: assistantText,
        sender: 'assistant',
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Неизвестная ошибка';
      Alert.alert('Ошибка', errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const startRecording = async () => {
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Ошибка', 'Требуется разрешение на доступ к микрофону для записи голоса.');
        return;
      }

      const newRecording = new Audio.Recording();
      await newRecording.prepareToRecordAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      await newRecording.startAsync();

      setRecording(newRecording);
      setIsRecording(true);
    } catch (error) {
      console.error('Ошибка при начале записи:', error);
      Alert.alert('Ошибка', 'Не удалось начать запись голоса.');
    }
  };

  const stopRecording = async () => {
    if (!recording) return;

    try {
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();

      setRecording(null);
      setIsRecording(false);

      if (uri) {
        await transcribeAudio(uri);
      }
    } catch (error) {
      console.error('Ошибка при остановке записи:', error);
      Alert.alert('Ошибка', 'Не удалось остановить запись.');
    }
  };

  const transcribeAudio = async (audioUri: string) => {
    setIsLoading(true);

    try {
      // Создание FormData для отправки аудиофайла
      const formData = new FormData();

      // Добавление аудиофайла
      const audioFile = {
        uri: audioUri,
        type: 'audio/m4a',
        name: 'voice_message.m4a',
      };

      formData.append('file', audioFile as any);
      formData.append('language', 'ru');
      formData.append('prompt', 'Это голосовое сообщение на русском языке.');

      // Отправка на Whisper API через Manus
      const response = await axios.post(
        `${MANUS_API_URL}/api/audio/transcribe`,
        formData,
        {
          headers: {
            'Authorization': `Bearer ${MANUS_API_KEY}`,
            'Content-Type': 'multipart/form-data',
          },
          timeout: 30000,
        }
      );

      const transcribedText = response.data.text || response.data.result?.text || '';

      if (transcribedText && transcribedText.trim()) {
        await sendMessage(transcribedText);
      } else {
        Alert.alert('Ошибка', 'Не удалось распознать речь. Пожалуйста, попробуйте ещё раз.');
      }
    } catch (error) {
      console.error('Ошибка при транскрипции:', error);
      Alert.alert('Ошибка', 'Не удалось обработать аудиофайл. Проверьте подключение к интернету.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.innerContainer}
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Джарвис</Text>
          <Text style={styles.headerSubtitle}>AI-ассистент</Text>
        </View>

        <ScrollView
          ref={scrollViewRef}
          style={styles.messagesContainer}
          contentContainerStyle={styles.messagesContent}
          onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
        >
          {messages.map((message) => (
            <View
              key={message.id}
              style={[
                styles.messageWrapper,
                message.sender === 'user' ? styles.userMessageWrapper : styles.assistantMessageWrapper,
              ]}
            >
              <View
                style={[
                  styles.messageBubble,
                  message.sender === 'user' ? styles.userMessage : styles.assistantMessage,
                ]}
              >
                <Text
                  style={[
                    styles.messageText,
                    message.sender === 'user' ? styles.userMessageText : styles.assistantMessageText,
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
              <Text style={styles.loadingText}>Джарвис обрабатывает запрос...</Text>
            </View>
          )}
        </ScrollView>

        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder="Напишите сообщение на русском..."
            placeholderTextColor="#666"
            value={inputText}
            onChangeText={setInputText}
            editable={!isLoading}
            multiline
            maxHeight={100}
            returnKeyType="send"
            onSubmitEditing={() => sendMessage(inputText)}
          />

          <TouchableOpacity
            style={[styles.sendButton, isLoading && styles.sendButtonDisabled]}
            onPress={() => sendMessage(inputText)}
            disabled={isLoading || !inputText.trim()}
          >
            <Text style={styles.sendButtonText}>➤</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.voiceButton, isRecording && styles.voiceButtonActive]}
            onPress={isRecording ? stopRecording : startRecording}
            disabled={isLoading}
          >
            <Text style={styles.voiceButtonText}>{isRecording ? '⏹' : '🎤'}</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0e27',
  },
  innerContainer: {
    flex: 1,
  },
  header: {
    paddingTop: 12,
    paddingBottom: 12,
    paddingHorizontal: 16,
    backgroundColor: '#0f1535',
    borderBottomWidth: 2,
    borderBottomColor: '#00d4ff',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#00d4ff',
    textShadowColor: '#0099ff',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#0099ff',
    marginTop: 4,
    fontStyle: 'italic',
  },
  messagesContainer: {
    flex: 1,
  },
  messagesContent: {
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  messageWrapper: {
    marginVertical: 6,
    flexDirection: 'row',
  },
  userMessageWrapper: {
    justifyContent: 'flex-end',
  },
  assistantMessageWrapper: {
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
    backgroundColor: '#1a2555',
    borderBottomLeftRadius: 2,
    borderWidth: 1,
    borderColor: '#00d4ff',
  },
  messageText: {
    fontSize: 14,
    lineHeight: 20,
  },
  userMessageText: {
    color: '#fff',
  },
  assistantMessageText: {
    color: '#00d4ff',
  },
  timestamp: {
    fontSize: 11,
    marginTop: 4,
  },
  userTimestamp: {
    color: 'rgba(255, 255, 255, 0.7)',
  },
  assistantTimestamp: {
    color: 'rgba(0, 212, 255, 0.7)',
  },
  loadingContainer: {
    alignItems: 'center',
    marginVertical: 20,
  },
  loadingText: {
    color: '#00d4ff',
    marginTop: 12,
    fontSize: 14,
  },
  inputContainer: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#0f1535',
    borderTopWidth: 2,
    borderTopColor: '#00d4ff',
    gap: 8,
  },
  input: {
    flex: 1,
    backgroundColor: '#1a2555',
    color: '#fff',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#00d4ff',
    fontSize: 14,
    maxHeight: 100,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#0099ff',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#00d4ff',
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
  sendButtonText: {
    fontSize: 20,
    color: '#fff',
  },
  voiceButton: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#1a2555',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#00d4ff',
  },
  voiceButtonActive: {
    backgroundColor: '#ff3333',
    borderColor: '#ff6666',
  },
  voiceButtonText: {
    fontSize: 20,
  },
});
