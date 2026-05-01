# Jarvis AI Assistant Mobile App - Инструкции по сборке

## Описание проекта

Полнофункциональное мобильное приложение AI-ассистента на русском языке, построенное на Expo React Native с Jarvis-темой (тёмный фон, голубые неоновые акценты).

### Особенности:

1. **Русскоязычный интерфейс** - все текст и ответы только на русском языке
2. **AI-чат** - интеграция с LLM для интеллектуальных ответов
3. **Голосовой ввод** - запись и транскрипция голоса через Whisper API (русский язык)
4. **Jarvis-тема** - тёмный фон (#0a0e27), голубые неоновые акценты (#00d4ff, #0099ff)
5. **История сообщений** - сохранение диалога в рамках сессии
6. **Оптимизированная конфигурация** - все зависимости согласованы, нет ошибок сборки

## Технический стек

- **Expo SDK 54**
- **React Native 0.81.5**
- **React 19.1.0**
- **TypeScript**
- **expo-av** - для работы с аудио
- **expo-router** - маршрутизация
- **axios** - HTTP запросы

## Сборка Android APK

### Требования:

1. Node.js 18+ и npm
2. Expo CLI: `npm install -g expo-cli`
3. EAS CLI: `npm install -g eas-cli`
4. Аккаунт Expo (https://expo.dev)

### Шаги сборки:

```bash
# 1. Перейти в директорию проекта
cd /home/ubuntu/jarvis-mobile

# 2. Установить зависимости
npm install

# 3. Инициализировать EAS (если необходимо)
npx eas build:configure

# 4. Запустить сборку Android APK
npx eas build --platform android --profile preview

# 5. Дождаться завершения сборки (обычно 10-15 минут)
# Ссылка на загруженный APK будет выведена в консоль
```

## Структура проекта

```
jarvis-mobile/
├── app/
│   ├── _layout.tsx          # Конфигурация маршрутизации
│   └── index.tsx            # Главный экран чата
├── assets/
│   └── images/              # Иконки и splash-экраны
├── app.json                 # Конфигурация Expo
├── eas.json                 # Конфигурация EAS Build
├── package.json             # Зависимости
└── tsconfig.json            # TypeScript конфигурация
```

## Переменные окружения

Приложение использует следующие переменные окружения (автоматически инжектируются Manus):

- `BUILT_IN_FORGE_API_URL` - URL API для LLM и Whisper
- `BUILT_IN_FORGE_API_KEY` - API ключ для доступа к сервисам

## GitHub Actions - Альтернативный способ сборки

**ВАЖНО:** EAS Build в настоящее время недоступен из-за критической ошибки Gradle. Используйте GitHub Actions для сборки APK.

### Настройка GitHub Actions

#### 1. Создайте Expo Token

1. Перейдите на https://expo.dev/settings/tokens
2. Нажмите "Create Token"
3. Назовите его "GitHub Actions"
4. Скопируйте токен

#### 2. Добавьте Secret в GitHub репозиторий

1. Перейдите в **Settings** → **Secrets and variables** → **Actions**
2. Нажмите **New repository secret**
3. Имя: `EXPO_TOKEN`
4. Значение: Вставьте токен из шага 1
5. Нажмите **Add secret**

#### 3. Запустите сборку

**Автоматически** (при push в main/master):
```bash
git push origin main
```

**Вручную** (через GitHub UI):
1. Перейдите в **Actions** → **Build Expo APK**
2. Нажмите **Run workflow**
3. Выберите тип сборки (preview/production)
4. Нажмите **Run workflow**

#### 4. Загрузите APK

1. Дождитесь завершения workflow (обычно 10-15 минут)
2. Перейдите в **Actions** → последний запуск
3. Скачайте **app-release** из раздела Artifacts
4. Распакуйте ZIP и получите `app-release.apk`

## Возможные проблемы и решения

### Ошибка: "expo-permissions is deprecated"
**Решение:** Пакет уже удалён из проекта. Используется встроенная система разрешений Expo.

### Ошибка: "Invalid @expo/config-plugins version"
**Решение:** Версии выровнены (54.0.4 для SDK 54). Проверьте `npm ls @expo/config-plugins`.

### Ошибка: "Cannot find icon/splash image"
**Решение:** Убедитесь, что все файлы присутствуют в `assets/images/`:
- icon.png
- splash-icon.png
- android-icon-foreground.png
- android-icon-background.png

## Контакты и поддержка

Для вопросов по сборке обратитесь к документации Expo:
- https://docs.expo.dev/build/setup/
- https://docs.expo.dev/build-reference/android/
