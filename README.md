# Static HTML on GitHub Pages

Place public HTML files in the repository root. The `index.html` file is the site's starting page.

To publish, open **Settings → Pages** in the GitHub repository and set the build and deployment source to **GitHub Actions**. The workflow publishes the repository root on pushes to `main`; it can also be started manually from the **Actions** tab.

## Пауза на кофе

[Открыть 3D-кофейню](games/coffee-ritual/) — медитативная игра с эспрессо, американо, капучино и посетителями. Ссылка добавлена в главный `index.html` и открывает игру в новой вкладке.

Исходники и все игровые ресурсы находятся в `games/coffee-ritual/`. Подробное управление описано в [README игры](games/coffee-ritual/README.md). Кофейня использует существующую публикацию всего репозитория на GitHub Pages; установка зависимостей и сборка не требуются.

Проверка игровой логики из корня репозитория:

```bash
node --test tests/coffee-ritual.test.mjs
```

## DUSTLINE

[Играть в DUSTLINE](games/dustline-shooter/) · [Скачать ZIP игры](games/dustline-shooter/dustline.zip)

Научно-фантастический шутер 4×4: один игрок и семь ботов, пистолет и нож. Обновлённая Material Edition добавляет детализированные модели, собственные PBR-текстуры и эффекты освещения. Исходники и отдельные GLB-модели находятся в `games/dustline-shooter/dustline/`; [инструкции](games/dustline-shooter/README.md).
