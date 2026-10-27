# F1 Telemetry

Веб-приложение для просмотра телеметрии, результатов и статистики сессий Formula 1.
Данные хранятся в CSV-файлах и готовятся парсерами из PDF-отчётов FIA.

## Возможности

- Выбор года, этапа и типа сессии.
- Графики времени круга, отставания, средней скорости и истории позиций.
- Результаты гонок, квалификаций и практик.
- Лучшие сектора, максимальные скорости и карта секторов.
- Таблицы личного зачёта и Кубка конструкторов.
- Обновление данных из интерфейса и загрузка фотографий гонщиков.

## Стек

- Frontend: React 19, TypeScript, Vite, MUI, Recharts.
- Backend: FastAPI, pandas, PDF/OCR-парсеры.
- Python: 3.12+.
- Node.js: 20+.

## Структура

```text
backend/
  app/             FastAPI-приложение и сервисы
  fia_parser/      парсеры PDF/изображений в CSV
  data/            данные по годам, этапам и сессиям
frontend/
  src/             React-приложение
  public/          изображения, трассы, флаги и фото гонщиков
start.bat          запуск backend и frontend
```

## Установка

```powershell
cd backend
python -m venv venv
venv\Scripts\python.exe -m pip install -r requirements.txt

cd ..\frontend
npm.cmd install
```

## Запуск

Из корня проекта:

```powershell
.\start.bat
```

Или вручную в двух терминалах:

```powershell
backend\venv\Scripts\python.exe backend\run.py
```

```powershell
cd frontend
npm.cmd run dev
```

Frontend: `http://localhost:5173`  
API и Swagger: `http://localhost:8000` и `http://localhost:8000/docs`

Адрес API можно переопределить в `frontend/.env.local`:

```dotenv
VITE_API_BASE_URL=http://localhost:8000
```

## Данные

Ожидаемая структура:

```text
backend/data/<year>/<race>/<session>/*.csv
```

Типы сессий: `race`, `qualifying`, `sprint`, `sprint_qualifying`,
`practice_1`, `practice_2`, `practice_3`.

## Загрузка PDF с FIA

`backend/fia_parser/downloader.py` скачивает все timing-PDF этапа и раскладывает их по папкам сессий.

```powershell
backend\venv\Scripts\python.exe backend\fia_parser\downloader.py "https://www.fia.com/events/fia-formula-one-world-championship/season-2026/united-states-grand-prix/event-timing"
```

Можно передать только slug этапа:

```powershell
backend\venv\Scripts\python.exe backend\fia_parser\downloader.py united-states-grand-prix --year 2026
```

- Загрузчик сам находит существующую папку этапа (например, `16. USA austin`) и создаёт нужные папки сессий.
- Уже скачанные PDF пропускаются; для повторной загрузки используйте `--overwrite`.
- `--dry-run` показывает план без скачивания.
- `--race-folder "16. USA austin"` задаёт папку этапа вручную.
- `--sessions race,qualifying,practice_1` ограничивает набор сессий.
- Поддерживаются `race`, `qualifying`, `sprint`, `sprint_qualifying`, `practice_1`, `practice_2`, `practice_3`.
- PDF сохраняются с оригинальными именами FIA, а не переименовываются.

В веб-интерфейсе кнопка `Скачать PDF с FIA` скачивает документы только для
выбранной сессии и складывает их в соответствующую папку этапа. Уже имеющиеся
PDF пропускаются, поэтому кнопку можно нажимать после каждой сессии.

## Проверки

```powershell
cd frontend
npm.cmd run lint
npm.cmd run build

cd ..
backend\venv\Scripts\python.exe -m compileall -q backend\app backend\fia_parser backend\run.py
```
