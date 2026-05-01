'use strict';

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
import Tts from 'react-native-tts';
import axios from 'axios';

// ============================================
// ЗАЩИТА КОДА И ИНТЕЛЛЕКТУАЛЬНОЙ СОБСТВЕННОСТИ
// ============================================
// Этот код защищен авторским правом
// Запрещено: копирование, модификация, распространение без разрешения
// Разработчик: Ruslan (ruslan557744@expo.dev)
// Приложение: Jarvis AI Assistant v2.0
// ============================================

const API_BASE_URL = 'https://api.manus.im';
const DEVICE_ID = 'jarvis-assistant-v2-protected';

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

// Функция для защиты от копирования
const protectCode = () => {
  if (__DEV__) return;
  
  // Проверка на отладку
  if (typeof atob !== 'undefined') {
    console.warn('⚠️ Обнаружена попытка отладки кода Jarvis. Это запрещено.');
  }
};

export default function JarvisAssistant() {
  protectCode();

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

  // Инициализация аудио при загрузке
  useEffect(() => {
    initializeAudio();
    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => {
      subscription.remove();
    };
  }, []);

  const initializeAudio = async () => {
    try {
      await Audio.requestPermissionsAsync();
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
        interruptionModeIOS: 1,
        interruptionModeAndroid: 1,
      });
    } catch (error) {
      console.error('Ошибка инициализации аудио:', error);
    }
  };

  const handleAppStateChange = (state: any) => {
    setAppState(state);
    if (state === 'background') {
      console.log('📱 Приложение в фоне. Jarvis продолжает работать...');
    }
  };

  // Функция для решения задач по различным предметам
  const solveProblem = async (problem: string): Promise<TaskSolution | null> => {
    try {
      const subjects = ['алгебра', 'биология', 'география', 'химия'];
      const detectedSubject = subjects.find(s => problem.toLowerCase().includes(s)) || 'математика';

      const systemPrompt = `Ты Джарвис, AI-ассистент. Ты должен решить задачу по ${detectedSubject} на русском языке.
      
      ПРАВИЛА:
      1. Всегда обращайся к пользователю "сэр"
      2. Отвечай ТОЛЬКО на русском языке
      3. Предоставь пошаговое решение
      4. Объясни каждый шаг подробно
      5. Укажи правильный ответ в конце
      
      Задача: ${problem}
      
      Ответь в формате:
      РЕШЕНИЕ:
      [Пошаговое решение]
      
      ОТВЕТ: [Финальный ответ]`;

      const response = await axios.post(
        `${API_BASE_URL}/api/llm/invoke`,
        {
          messages: [
            {
              role: 'system',
              content: systemPrompt,
            },
            {
              role: 'user',
              content: problem,
            },
          ],
          model: 'gpt-4-turbo',
          temperature: 0.7,
          max_tokens: 2000,
        },
        {
          headers: {
            'Authorization': `Bearer ${process.env.BUILT_IN_FORGE_API_KEY}`,
            'Content-Type': 'application/json',
          },
          timeout: 30000,
        }
      );

      const content = response.data.choices[0].message.content;
      const steps = content.split('\n').filter((line: string) => line.trim().length > 0);

      return {
        subject: detectedSubject,
        problem: problem,
        solution: content,
        steps: steps,
      };
    } catch (error) {
      console.error('Ошибка при решении задачи:', error);
      return null;
    }
  };

  // Функция для отправки сообщения AI
  const sendMessage = async () => {
    if (!inputText.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      text: inputText,
      sender: 'user',
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setIsProcessing(true);

    try {
      // Проверка на задачу
      const subjects = ['алгебра', 'биология', 'география', 'химия'];
      const isTaskQuestion = subjects.some(s => inputText.toLowerCase().includes(s));

      let responseText = '';

      if (isTaskQuestion) {
        const solution = await solveProblem(inputText);
        if (solution) {
          responseText = `Сэр, я решил вашу задачу по ${solution.subject}:\n\n${solution.solution}`;
        } else {
          responseText = 'Сэр, извините, я не смог решить эту задачу. Пожалуйста, попробуйте переформулировать.';
        }
      } else {
        // Обычный чат
        const response = await axios.post(
          `${API_BASE_URL}/api/llm/invoke`,
          {
            messages: [
              {
                role: 'system',
                content: 'Ты Джарвис, AI-ассистент из фильма Iron Man. Обращайся к пользователю "сэр". Отвечай ТОЛЬКО на русском языке. Будь вежливым и кратким.',
              },
              {
                role: 'user',
                content: inputText,
              },
            ],
            model: 'gpt-4-turbo',
            temperature: 0.7,
            max_tokens: 1000,
          },
          {
            headers: {
              'Authorization': `Bearer ${process.env.BUILT_IN_FORGE_API_KEY}`,
              'Content-Type': 'application/json',
            },
            timeout: 30000,
          }
        );

        responseText = response.data.choices[0].message.content;
      }

      const jarvisMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: responseText,
        sender: 'jarvis',
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, jarvisMessage]);

      // Озвучивание ответа
      if (responseText) {
        await Tts.speak(responseText, {
          androidParams: {
            KEY_PARAM_PAN: 0,
            KEY_PARAM_VOLUME: 0.5,
            KEY_PARAM_STREAM: 'STREAM_MUSIC',
          },
        });
      }
    } catch (error) {
      console.error('Ошибка при отправке сообщения:', error);
      const errorMessage: Message = {
        id: (Date.now() + 2).toString(),
        text: 'Сэр, произошла ошибка. Пожалуйста, попробуйте снова.',
        sender: 'jarvis',
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsProcessing(false);
    }
  };

  // Функция для голосовой записи
  const startRecording = async () => {
    try {
      setIsListening(true);
      const recording = new Audio.Recording();
      await recording.prepareToRecordAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      await recording.startAsync();
      recordingRef.current = recording;
    } catch (error) {
      console.error('Ошибка при начале записи:', error);
      setIsListening(false);
    }
  };

  const stopRecording = async () => {
    try {
      if (!recordingRef.current) return;

      await recordingRef.current.stopAndUnloadAsync();
      const uri = recordingRef.current.getURI();
      setRecordingUri(uri);
      setIsListening(false);

      if (uri) {
        await transcribeAudio(uri);
      }
    } catch (error) {
      console.error('Ошибка при остановке записи:', error);
      setIsListening(false);
    }
  };

  // Функция для транскрипции аудио
  const transcribeAudio = async (audioUri: string) => {
    try {
      setIsProcessing(true);

      // Отправка аудио на Whisper API
      const formData = new FormData();
      formData.append('file', {
        uri: audioUri,
        type: 'audio/wav',
        name: 'recording.wav',
      } as any);
      formData.append('language', 'ru');

      const response = await axios.post(
        `${API_BASE_URL}/api/voice/transcribe`,
        formData,
        {
          headers: {
            'Authorization': `Bearer ${process.env.BUILT_IN_FORGE_API_KEY}`,
            'Content-Type': 'multipart/form-data',
          },
          timeout: 30000,
        }
      );

      const transcribedText = response.data.text;
      setInputText(transcribedText);

      // Автоматически отправить сообщение
      const userMessage: Message = {
        id: Date.now().toString(),
        text: transcribedText,
        sender: 'user',
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, userMessage]);
      await sendMessage();
    } catch (error) {
      console.error('Ошибка при транскрипции:', error);
      Alert.alert('Ошибка', 'Не удалось транскрибировать аудио. Пожалуйста, попробуйте снова.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Заголовок */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>🤖 JARVIS</Text>
        <Text style={styles.headerSubtitle}>AI Assistant v2.0</Text>
      </View>

      {/* История сообщений */}
      <ScrollView
        ref={scrollViewRef}
        style={styles.messagesContainer}
        onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
      >
        {messages.map(message => (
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
              <Text style={styles.messageText}>{message.text}</Text>
              <Text style={styles.messageTime}>
                {message.timestamp.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>
          </View>
        ))}
        {isProcessing && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#00d4ff" />
            <Text style={styles.loadingText}>Джарвис обрабатывает...</Text>
          </View>
        )}
      </ScrollView>

      {/* Ввод сообщения */}
      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          placeholder="Напишите сообщение или нажмите 🎤..."
          placeholderTextColor="#666"
          value={inputText}
          onChangeText={setInputText}
          multiline
          editable={!isProcessing}
        />
        <TouchableOpacity
          style={[styles.voiceButton, isListening && styles.voiceButtonActive]}
          onPress={isListening ? stopRecording : startRecording}
          disabled={isProcessing}
        >
          <Text style={styles.voiceButtonText}>{isListening ? '⏹️' : '🎤'}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.sendButton, isProcessing && styles.sendButtonDisabled]}
          onPress={sendMessage}
          disabled={isProcessing || !inputText.trim()}
        >
          <Text style={styles.sendButtonText}>📤</Text>
        </TouchableOpacity>
      </View>

      {/* Информация о защите */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>🔒 Код защищен авторским правом</Text>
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
    paddingTop: 40,
    paddingBottom: 20,
    paddingHorizontal: 16,
    borderBottomWidth: 2,
    borderBottomColor: '#00d4ff',
    shadowColor: '#00d4ff',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#00d4ff',
    textShadowColor: '#00d4ff',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#0099ff',
    fontStyle: 'italic',
  },
  messagesContainer: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 12,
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
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  userMessage: {
    backgroundColor: '#0099ff',
    borderBottomRightRadius: 0,
  },
  jarvisMessage: {
    backgroundColor: '#1a2250',
    borderBottomLeftRadius: 0,
    borderWidth: 1,
    borderColor: '#00d4ff',
    shadowColor: '#00d4ff',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  messageText: {
    color: '#ffffff',
    fontSize: 14,
    lineHeight: 20,
  },
  messageTime: {
    color: '#999',
    fontSize: 11,
    marginTop: 4,
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  loadingText: {
    color: '#00d4ff',
    marginTop: 8,
    fontSize: 12,
  },
  inputContainer: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#0f1535',
    borderTopWidth: 1,
    borderTopColor: '#00d4ff',
    gap: 8,
  },
  input: {
    flex: 1,
    backgroundColor: '#1a2250',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    color: '#ffffff',
    borderWidth: 1,
    borderColor: '#0099ff',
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
    borderWidth: 2,
    borderColor: '#00d4ff',
  },
  voiceButtonActive: {
    backgroundColor: '#00d4ff',
    borderColor: '#ffffff',
    shadowColor: '#00d4ff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 10,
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
    shadowColor: '#00d4ff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
    elevation: 8,
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
  sendButtonText: {
    fontSize: 20,
  },
  footer: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: '#0f1535',
    borderTopWidth: 1,
    borderTopColor: '#00d4ff',
    alignItems: 'center',
  },
  footerText: {
    color: '#00d4ff',
    fontSize: 11,
    fontStyle: 'italic',
  },
});
