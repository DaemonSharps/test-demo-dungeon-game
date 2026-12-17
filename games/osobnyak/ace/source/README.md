# Пиковый туз · ace

В папке находятся исходники шести циклов. Рисунок строится из векторных слоёв, а повороты, изгибы и мимика вычисляются в JavaScript. Каждый проект работает самостоятельно.

[Раскладка деталей](parts-sheet.svg) · [Привязки](parts-map.json) · [Модель](model.svg) · [Схема скелета](skeleton.svg) · [Детали](parts/) · [Координаты](skeleton.json)

## Устройство модели

Плечо, предплечье, полосатая манжета и кисть разделены. Кисти у карманов можно поворачивать отдельно. У каждой ноги есть бедро, голень, носок и кроссовок. Дальний рукав находится за курткой. Предплечье выходит вперёд, когда герой поднимает звезду. Герой приподнимает бровь, подмигивает и указывает рукой. Кисть поворачивается независимо от манжеты, а прядь и вихор двигаются с небольшой задержкой.

На листе красным отмечены центры вращения, попадающие в область рисунка. Детали показаны в разном масштабе. Стороны соответствуют исходной позе на экране.

В `parts-map.json` для каждой детали указаны кости `chain`, конец привязки `anchor`, координаты сустава `pivot` и границы `bounds` в единицах сцены. Границы заданы как `[x,y,ширина,высота]`. Координаты `pivotPx` отсчитываются от верхнего левого угла обрезанного PNG при двух пикселях на единицу. Центр может лежать за пределами картинки, например у глаз, которые поворачиваются вместе с головой.

## Просмотр

Скачайте всю папку `source` и откройте `scene.html` в браузере. Интернет и сервер не нужны. Выберите действие, скорость и слой. Поставьте воспроизведение на паузу и листайте кадры стрелками. Панель позволяет сохранить текущий кадр как SVG и позу как JSON. Кнопка «Все слои» вернёт модель целиком. Для деталей, скрытых в покое, просмотр открывает позу, в которой они видимы.

## Исходники и экспорт

- [skeleton.js](skeleton.js) содержит исходную геометрию, расчёты суставов и индивидуальные движения. Метки `part()` выделяют элементы, а `bone()` фиксирует оси звеньев для просмотра и экспорта. 
- [scene.js](scene.js) управляет временем, фазами движений, камерой, фоном, тенью, звездой и эффектами. [layers.js](layers.js) преобразует локальные координаты и рисует скелет.
- [model.svg](model.svg) содержит слои первого кадра покоя с метками `data-part`. [parts/](parts/) содержит 39 отдельных прозрачных SVG на общем холсте 512 × 512, включая звезду для подбора. В таблице ниже указан кадр, из которого взята каждая деталь. Эти SVG получены напрямую из исходных векторных фигур. Сцена берёт рисунок из кода, поэтому правки отдельных экспортированных файлов не меняют анимацию.
- [skeleton.svg](skeleton.svg) показывает опорную позу. Число звеньев в покое — 22. Положение осей взято из расчётов модели. Для цельных рисованных форм, например прядей и складок, оси служат ориентирами.
- [skeleton.json](skeleton.json) содержит опорную позу, список деталей и координаты всех 858 кадров. Это формат проекта. В `clips[action]` массивы `names` и `parents` задают звенья и их родителей. `frames[i][j]` содержит начало и конец звена j в кадре i в порядке `[x1,y1,x2,y2]`. Значение `null` отмечает отсутствующее звено. Отсчёт кадров начинается с нуля. Координаты отсчитываются от левого верхнего угла, ось Y направлена вниз. Для перехода из `viewBox` в пиксели умножьте значения на 512/460. Камера и отражение учтены.

## Сборка

Для повторной сборки нужны Node.js 24, npm и FFmpeg в PATH. Выполните в этой папке

```sh
npm install
npm run build
```

Готовые GIF появятся в `build/gifs/ace/`, промежуточные кадры в `build/frames/ace/`. Для сборки одного действия выполните `node render.js jump`. Полёт или шаг влево получается отражением вправо, поэтому сборка одного направления создаёт оба. После изменения исходного кода `npm run export` обновит модель, детали и скелет. Для обновления листов и таблиц привязок всех девяти героев запустите `node editor/sheets.cjs` из общей папки, установив зависимости в `ember/source`. Сохраните собственные правки экспортированных файлов перед повторным экспортом.

| Движение | Кадры | Время при 50 кадрах/с |
|---|---:|---:|
| idle | 300 | 6 с |
| left | 70 | 1,4 с |
| right | 70 | 1,4 с |
| jump | 110 | 2,2 с |
| pickup | 180 | 3,6 с |
| dance | 128 | 2,56 с |

## Детали

| Деталь | Файл SVG | Кости | Действие | Кадр |
|---|---|---|---|---:|
| Прядь у виска | [hair-temple](parts/hair-temple.svg) | `head` | idle | 0 |
| Лицо | [face](parts/face.svg) | `head` | idle | 0 |
| Волосы сзади | [hair-back](parts/hair-back.svg) | `hair-back` | idle | 0 |
| Вихор | [hair-tuft](parts/hair-tuft.svg) | `hair-tuft` | idle | 0 |
| Длинные пряди | [hair-locks](parts/hair-locks.svg) | `hair-locks` | idle | 0 |
| Чёлка | [hair-bangs](parts/hair-bangs.svg) | `hair-bangs` | idle | 0 |
| Глаз · Л | [eye-left](parts/eye-left.svg) | `head` | idle | 0 |
| Глаз · П | [eye-right](parts/eye-right.svg) | `head` | idle | 0 |
| Брови | [brows](parts/brows.svg) | `head` | idle | 0 |
| Рот | [mouth](parts/mouth.svg) | `head` | idle | 0 |
| Шея | [neck](parts/neck.svg) | `torso` | idle | 0 |
| Футболка | [shirt](parts/shirt.svg) | `torso` | idle | 0 |
| Борт куртки · Л | [jacket-left](parts/jacket-left.svg) | `torso` | idle | 0 |
| Борт куртки · П | [jacket-right](parts/jacket-right.svg) | `torso` | idle | 0 |
| Верх брюк | [pelvis](parts/pelvis.svg) | `torso` | idle | 0 |
| Воротник | [collar](parts/collar.svg) | `torso` | idle | 0 |
| Пуговицы | [buttons](parts/buttons.svg) | `torso` | idle | 0 |
| Рукав · Л | [sleeve-left](parts/sleeve-left.svg) | `arm-left` | idle | 0 |
| Рукав · П | [sleeve-right](parts/sleeve-right.svg) | `arm-right` | idle | 0 |
| Пика на рукаве | [spade](parts/spade.svg) | `arm-right` | idle | 0 |
| Предплечье · Л | [forearm-left](parts/forearm-left.svg) | `forearm-left` | idle | 0 |
| Предплечье · П | [forearm-right](parts/forearm-right.svg) | `forearm-right` | idle | 0 |
| Манжета · Л | [cuff-left](parts/cuff-left.svg) | `forearm-left` | idle | 0 |
| Манжета · П | [cuff-right](parts/cuff-right.svg) | `forearm-right` | idle | 0 |
| Сжатая кисть · Л | [hand-left](parts/hand-left.svg) | `hand-left` | left | 0 |
| Сжатая кисть · П | [hand-right](parts/hand-right.svg) | `hand-right` | left | 0 |
| Кисть у кармана · Л | [pocket-hand-left](parts/pocket-hand-left.svg) | `hand-left` | idle | 0 |
| Кисть у кармана · П | [pocket-hand-right](parts/pocket-hand-right.svg) | `hand-right` | idle | 0 |
| Палец вперёд · Л | [pointing-hand-left](parts/pointing-hand-left.svg) | `hand-left` | dance | 0 |
| Палец вперёд · П | [pointing-hand-right](parts/pointing-hand-right.svg) | `hand-right` | idle | 130 |
| Бедро · Л | [thigh-left](parts/thigh-left.svg) | `thigh-left` | idle | 0 |
| Бедро · П | [thigh-right](parts/thigh-right.svg) | `thigh-right` | idle | 0 |
| Голень · Л | [pants-left](parts/pants-left.svg) | `shin-left` | idle | 0 |
| Голень · П | [pants-right](parts/pants-right.svg) | `shin-right` | idle | 0 |
| Носок · Л | [sock-left](parts/sock-left.svg) | `shin-left` | idle | 0 |
| Носок · П | [sock-right](parts/sock-right.svg) | `shin-right` | idle | 0 |
| Кроссовок · Л | [boot-left](parts/boot-left.svg) | `boot-left` | idle | 0 |
| Кроссовок · П | [boot-right](parts/boot-right.svg) | `boot-right` | idle | 0 |
| Звезда для подбора | [pickup-star](parts/pickup-star.svg) | `star` | pickup | 72 |
