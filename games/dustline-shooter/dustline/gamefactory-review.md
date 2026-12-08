# GameFactory-3A: проверка применимости

Проверено 8 декабря 2026 года: публичная ветка `main`. Это просмотр документации, адаптера и установочных скриптов, а не полный аудит безопасности или запуск всего фреймворка.

GameFactory-3A подходит как инструментарий для Three.js: есть адаптер, пример FPS с pointer lock, hitscan, оружием, перезарядкой и HUD. Готовой реализации команд 4×4, навигации и поведения FPS-ботов в просмотренных исходниках нет; эти системы требуется создавать для игры.

Генерация простых твёрдых объектов может идти процедурно, без GPU и API-ключей. Для сложных моделей и персонажей предлагаются Tripo/Meshy или локальный TRELLIS.2, с отдельными требованиями к сервисам и оборудованию. Аудио можно получать через отдельный WAV-конвейер. Демонстрации также используют сторонние ассеты, поэтому они не доказывают полностью самостоятельную генерацию всего содержимого.

Адаптер описывает Node 20+, Three.js r185 и инструменты Vite/Vitest. Проверка `project.validate` не проверяет реальный бой, навигацию или поведение в браузере. В DUSTLINE установлен локальный Three.js 0.186.1, закреплённый Studio; игра реализована самостоятельно на классических скриптах с процедурной геометрией и синтезированными WAV. GameFactory не устанавливался и не выполнялся. Его исходники не скопированы в игру.

`setup_env.sh` создаёт Conda-окружение; его режим `--force` удаляет выбранное окружение перед созданием. Для этой небольшой браузерной игры отдельное Conda-окружение не понадобилось. Лицензия фреймворка — Apache-2.0; модели, данные и сторонние ассеты сохраняют собственные лицензии. Это нужно учитывать при использовании готовых пакетов из примеров.

Источники:

- [README и возможности](https://github.com/OpenDCAI/GameFactory-3A/blob/main/README.md)
- [Пример FPS](https://github.com/OpenDCAI/GameFactory-3A/blob/main/engine_adapters/three_js/examples/fps-example/src/index.js)
- [Контракт Three.js и ограничения проверки](https://github.com/OpenDCAI/GameFactory-3A/blob/main/agent_skills/engine_context/three_js_api.md)
- [Установка адаптера](https://github.com/OpenDCAI/GameFactory-3A/blob/main/scripts/engine_install/three_js/README.md)
- [Установочный скрипт](https://github.com/OpenDCAI/GameFactory-3A/blob/main/scripts/engine_install/three_js/setup_env.sh)
- [Apache-2.0](https://github.com/OpenDCAI/GameFactory-3A/blob/main/LICENSE)
