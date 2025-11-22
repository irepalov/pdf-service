# PDF Service - Обзор проекта

## Описание
Микросервис для генерации PDF-отчетов с визуализацией результатов анкетирования в виде "Цветка здоровья". Сервис на Node.js + Express, использует PDFKit для генерации PDF с поддержкой кириллицы через шрифты Noto Sans.

## Расположение
`/Users/irepalov/pdf-service/`

## Технологический стек
- **Node.js** + **Express.js** v5.1.0
- **PDFKit** v0.17.2 (для генерации PDF)
- **pdf-lib** v1.17.1 (указана в зависимостях, но не используется)
- **Docker** + **Docker Compose**
- **Noto Sans** шрифты (для поддержки кириллицы)

## Структура проекта
```
├── index.js              # Основной файл (367 строк)
├── package.json          # Зависимости
├── package-lock.json
├── Dockerfile           # Node 20-alpine
├── docker-compose.yml   # Порты 3001:3000
├── fonts/               # Noto Sans шрифты (используются!)
│   ├── NotoSans-VariableFont_wdth,wght.ttf
│   └── NotoSans-Italic-VariableFont_wdth,wght.ttf
└── flower-test.pdf      # Пример сгенерированного PDF
```

## Шрифты
Проект использует шрифты **Noto Sans** для корректного отображения кириллицы:
- `NotoSans` - основной шрифт (заменяет Helvetica)
- `NotoSans-Italic` - курсивный вариант
- Шрифты регистрируются в функциях `generatePdf()` и `generatePdfBuffer()`

## API Endpoints

### GET /
Проверка статуса сервиса
- Ответ: `{ "status": "ok", "message": "PDF service is running" }`

### POST /generate-pdf
Генерация PDF-отчета
- Content-Type: application/json
- Limit: 1mb
- Возвращает: PDF файл (application/pdf)
- Имя файла: "flower_of_health.pdf"

## Основные функции в index.js

### Вспомогательные функции
- `cmToPt(cm)` - конвертация см в points (1 см = 28.35 pt)
- `formatValue(value)` - форматирование значений (null → '')
- `ensureSpace(doc, neededHeight)` - проверка места на странице, добавление новой при необходимости

### Генерация PDF
1. **drawHeader(doc, data)** (строки 17-73)
   - Заголовок с title и description (центрирован)
   - Метаданные анкеты: ID, количество вопросов/блоков, макс балл, время прохождения
   - Данные пользователя: user_id, phone, timezone
   - Временные метки: started_at, completed_at
   - Финальный балл: user_answer_final_score
   - Использует шрифт NotoSans

2. **drawCategories(doc, data)** (строки 84-148)
   - Отображение категорий вопросов (сортировка по order)
   - Каждая категория: заголовок (центрирован)
   - Вопросы: `order. text : answer` (1/0/-)
   - Итоги: "Сумма баллов по блоку: X из Y"
   - Использует шрифт NotoSans

3. **drawHealthFlower(doc, data)** (строки 150-276)
   - Визуализация "Цветок здоровья"
   - Центральный круг (радиус 1.8 см)
   - Лепестки (длина 7 см, ширина 2.5 см) вокруг центра
   - Каждый лепесток = категория (до 10 вопросов)
   - Лепесток разделен на 10 сегментов
   - Сегмент закрашен цветом если user_answer=1, белый если 0
   - Цвета лепестков (7 цветов): #ff6b6b, #ffb869, #ffe66d, #6bcb77, #4d96ff, #9d4edd, #ff6f91
   - Названия категорий размещены вокруг цветка (шрифт NotoSans)

### Экспорт
- `generatePdf(data, outputPath)` - генерация в файл
- `generatePdfBuffer(data)` - генерация в Buffer
- Обе функции регистрируют шрифты NotoSans и NotoSans-Italic

## Формат входных данных
```javascript
{
  title: string,
  description: string,
  questionnaire_id: number/string,
  total_questions: number,
  total_categories: number,
  max_score: number,
  estimated_time_minutes: number,
  user_id: string,
  user_phone_number: string,
  user_time_zone: string,
  started_at: string (datetime),
  completed_at: string (datetime),
  user_answer_final_score: number,
  categories: [
    {
      order: number,
      category_title: string (или category_name),
      max_score: number,
      user_answers_score: number,
      questions: [
        {
          order: number,
          text: string,
          user_answer: 0|1|null
        }
      ]
    }
  ]
}
```

## Docker конфигурация
- **Image**: node:20-alpine
- **Working dir**: /app
- **Порты**: 3001 (host) → 3000 (container)
- **Restart**: unless-stopped
- **Container name**: pdf-service

## Константы
- `CM_TO_PT = 28.35` - коэффициент конвертации
- Margins: 2 см (left/right/bottom)
- Header top: 1 см
- PDF размер: A4
- Express JSON limit: 1mb
- PORT: process.env.PORT || 3000

## Известные особенности
1. ✅ Шрифты Noto Sans подключены для поддержки кириллицы
2. pdf-lib в зависимостях, но не используется → можно удалить
3. Нет валидации входных данных
4. Нет обработки ошибок в деталях
5. Нет тестов
6. Нет README

## Запуск
- Локально: `npm start` (порт 3000)
- Docker: `docker-compose up` (порт 3001)

## Использование как модуля
```javascript
const { generatePdf, generatePdfBuffer } = require('./index.js');
await generatePdf(data, './output.pdf');
const buffer = await generatePdfBuffer(data);
```

## История изменений
- **2024-11-21**: Добавлена поддержка кириллицы через шрифты Noto Sans
  - Зарегистрированы шрифты NotoSans и NotoSans-Italic
  - Заменены все Helvetica/Helvetica-Bold на NotoSans
  - Исправлены нечитаемые символы в PDF
