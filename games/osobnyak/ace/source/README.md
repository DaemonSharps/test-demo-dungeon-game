# Пиковый туз · ace

В папке находятся исходники шести циклов. Рисунок строится из векторных слоёв, а повороты, изгибы и мимика вычисляются в JavaScript. Каждый проект работает самостоятельно.

[Модель](model.svg) · [Схема скелета](skeleton.svg) · [Детали](parts/) · [Координаты](skeleton.json)

## Просмотр

Скачайте всю папку `source` и откройте `scene.html` в браузере. Интернет и сервер не нужны. Выберите действие, скорость и слой. Поставьте воспроизведение на паузу и листайте кадры стрелками. Панель позволяет сохранить текущий кадр как SVG и позу как JSON. Кнопка «Все слои» вернёт модель целиком. Для деталей, скрытых в покое, просмотр открывает позу, в которой они видимы.

## Исходники и экспорт

- [skeleton.js](skeleton.js) содержит исходную геометрию, расчёты суставов и индивидуальные движения. Метки `part()` выделяют элементы, а `bone()` фиксирует оси звеньев для просмотра и экспорта. 
- [scene.js](scene.js) управляет временем, фазами движений, камерой, фоном, тенью, звездой и эффектами. [layers.js](layers.js) преобразует локальные координаты и рисует скелет.
- [model.svg](model.svg) содержит слои первого кадра покоя с метками `data-part`. [parts/](parts/) содержит 33 отдельных прозрачных SVG на общем холсте 512 × 512, включая звезду для подбора. В таблице ниже указан кадр, из которого взята каждая деталь. Эти SVG получены напрямую из исходных векторных фигур. Сцена берёт рисунок из кода, поэтому правки отдельных экспортированных файлов не меняют анимацию.
- [skeleton.svg](skeleton.svg) показывает опорную позу. В ней 22 звеньев. Положение осей взято из расчётов модели. Для цельных рисованных форм, например прядей и складок, оси служат ориентирами.
- [skeleton.json](skeleton.json) содержит опорную позу, список деталей и координаты всех 858 кадров. Это формат проекта. В `clips[action]` массивы `names` и `parents` задают звенья и их родителей. `frames[i][j]` содержит начало и конец звена j в кадре i в порядке `[x1,y1,x2,y2]`. Значение `null` отмечает отсутствующее звено. Отсчёт кадров начинается с нуля. Координаты отсчитываются от левого верхнего угла, ось Y направлена вниз. Для перехода из `viewBox` в пиксели умножьте значения на 512/460. Камера и отражение учтены.

## Сборка

Для повторной сборки нужны Node.js 24, npm и FFmpeg в PATH. Выполните в этой папке

```sh
npm install
npm run build
```

Готовые GIF появятся в `build/gifs/ace/`, промежуточные кадры в `build/frames/ace/`. Для сборки одного действия выполните `node render.js jump`. Полёт или шаг влево получается отражением вправо, поэтому сборка одного направления создаёт оба. После изменения исходного кода `npm run export` обновит модель, детали и скелет. Сохраните собственные правки экспортированных файлов перед повторным экспортом.

| Движение | Кадры | Время при 50 кадрах/с |
|---|---:|---:|
| idle | 300 | 6 с |
| left | 70 | 1,4 с |
| right | 70 | 1,4 с |
| jump | 110 | 2,2 с |
| pickup | 180 | 3,6 с |
| dance | 128 | 2,56 с |

## Детали

| Слой | Файл SVG | Действие | Кадр |
|---|---|---|---:|
| Бёдра | [pelvis](parts/pelvis.svg) | idle | 0 |
| Ботинок · Л | [boot-left](parts/boot-left.svg) | idle | 0 |
| Брюки · Л | [pants-left](parts/pants-left.svg) | idle | 0 |
| Ботинок · П | [boot-right](parts/boot-right.svg) | idle | 0 |
| Брюки · П | [pants-right](parts/pants-right.svg) | idle | 0 |
| Рукав · Л | [sleeve-left](parts/sleeve-left.svg) | idle | 0 |
| Шея | [neck](parts/neck.svg) | idle | 0 |
| Воротник | [collar](parts/collar.svg) | idle | 0 |
| Рубашка | [shirt](parts/shirt.svg) | idle | 0 |
| Пиджак · Л | [jacket-left](parts/jacket-left.svg) | idle | 0 |
| Пиджак · П | [jacket-right](parts/jacket-right.svg) | idle | 0 |
| Пуговицы | [buttons](parts/buttons.svg) | idle | 0 |
| Предплечье · Л | [forearm-left](parts/forearm-left.svg) | idle | 0 |
| Рукав · П | [sleeve-right](parts/sleeve-right.svg) | idle | 0 |
| Пика | [spade](parts/spade.svg) | idle | 0 |
| Предплечье · П | [forearm-right](parts/forearm-right.svg) | idle | 0 |
| Затылок | [hair-back](parts/hair-back.svg) | idle | 0 |
| Лицо | [face](parts/face.svg) | idle | 0 |
| Брови | [brows](parts/brows.svg) | idle | 0 |
| Глаз · П | [eye-right](parts/eye-right.svg) | idle | 0 |
| Глаз · Л | [eye-left](parts/eye-left.svg) | idle | 0 |
| Рот | [mouth](parts/mouth.svg) | idle | 0 |
| Прядь у виска | [hair-temple](parts/hair-temple.svg) | idle | 0 |
| Вихор | [hair-tuft](parts/hair-tuft.svg) | idle | 0 |
| Пряди | [hair-locks](parts/hair-locks.svg) | idle | 0 |
| Чёлка | [hair-bangs](parts/hair-bangs.svg) | idle | 0 |
| Манжета · Л | [cuff-left](parts/cuff-left.svg) | idle | 0 |
| Манжета · П | [cuff-right](parts/cuff-right.svg) | idle | 0 |
| Указательный жест · П | [pointing-hand-right](parts/pointing-hand-right.svg) | dance | 60 |
| Кисть · Л | [hand-left](parts/hand-left.svg) | left | 0 |
| Кисть · П | [hand-right](parts/hand-right.svg) | left | 0 |
| Звезда | [pickup-star](parts/pickup-star.svg) | pickup | 18 |
| Указательный жест · Л | [pointing-hand-left](parts/pointing-hand-left.svg) | dance | 0 |
