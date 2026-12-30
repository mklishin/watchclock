# HandClock AR

AR-часы на руке в мобильном браузере: Casio Vintage (цифровые) и Breitling Superocean Heritage (механические). Всё работает на клиенте, сервер не нужен.

## Возможности
- Трекинг руки (MediaPipe HandLandmarker)
- Точное время устройства
- Подсветка Casio
- Предупреждение о слабом свете и Minimal Mode
- Заглушка с QR-кодом на десктопе

## Требования
- Смартфон: Android Chrome или iOS Safari / Chrome
- HTTPS и доступ к камере
- Интернет (WASM и модель загружаются с CDN)

## Локальный запуск
Нужен Node.js 22.

```bash
npm ci
npm run dev
```

Камера на телефоне не заработает по обычному `http://<IP>`: нужен HTTPS. Для проверки камеры используйте GitHub Pages или HTTPS-туннель.

## Публикация на GitHub Pages
1. Создайте репозиторий на GitHub (на бесплатном тарифе — публичный).
2. Распакуйте архив и в папке проекта выполните:

```bash
git init
git add .
git commit -m "HandClock AR 1.0"
git branch -M main
git remote add origin https://github.com/mklishin/watchclock.git
git push -u origin main
```

3. На GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. Откройте вкладку **Actions** и дождитесь зелёного статуса `deploy`. Если первый запуск упал, потому что Pages ещё не был включён, нажмите **Re-run all jobs**.
5. Сайт: `https://mklishin.github.io/watchclock/`

Каждый следующий push в `main` обновляет сайт.

## Проверка после деплоя
- [ ] На компьютере видна только заглушка с QR
- [ ] На Android и iOS включается камера, часы появляются на руке
- [ ] Часы переключаются, подсветка работает
- [ ] В темноте появляется предупреждение
- [ ] Нет ошибок 404

## Если не работает
| Проблема | Что сделать |
|---|---|
| Нет запуска в Actions | Проверьте, что папка `.github` загружена и ветка называется `main` |
| Камера не включается | Разрешите камеру в настройках сайта; не открывайте во встроенном браузере мессенджера |
| «Не удалось запустить» | Проверьте интернет и доступ к `cdn.jsdelivr.net` и `storage.googleapis.com` |

## Структура
- `src/` — исходный код
- `.github/workflows/deploy.yml` — сборка и деплой
- `vite.config.ts` — настройки сборки (`base: './'`, имя репозитория указывать не нужно)

Названия Casio и Breitling принадлежат их правообладателям; проект с ними не связан.
