# Счастливчик · lucky

В папке находятся исходники шести циклов. Рисунок строится из векторных слоёв, а повороты, изгибы и мимика вычисляются в JavaScript. Каждый проект работает самостоятельно.

[Раскладка деталей](parts-sheet.svg) · [Привязки](parts-map.json) · [Модель](model.svg) · [Схема скелета](skeleton.svg) · [Детали](parts/) · [Координаты](skeleton.json)

## Устройство модели

Правая рука движется за курткой, а звезду поднимает ближняя рука. В прыжке и танце кисти поворачиваются по дуге вокруг локтей. Большие пальцы поворачиваются независимо от кулаков. В покое герой дважды подбрасывает монету и ловит её на палец. Между броском и ловлей монета летит по параболе. Время и высоту каждого броска можно задать в массиве `throws` в `skeleton.js`.

На листе красным отмечены центры вращения, попадающие в область рисунка. Детали показаны в разном масштабе. Стороны соответствуют исходной позе на экране.

В `parts-map.json` для каждой детали указаны кости `chain`, конец привязки `anchor`, координаты сустава `pivot` и границы `bounds` в единицах сцены. Границы заданы как `[x,y,ширина,высота]`. Координаты `pivotPx` отсчитываются от верхнего левого угла обрезанного PNG при двух пикселях на единицу. Центр может лежать за пределами картинки, например у глаз, которые поворачиваются вместе с головой.

## Просмотр

Скачайте всю папку `source` и откройте `scene.html` в браузере. Интернет и сервер не нужны. Выберите действие, скорость и слой. Поставьте воспроизведение на паузу и листайте кадры стрелками. Панель позволяет сохранить текущий кадр как SVG и позу как JSON. Кнопка «Все слои» вернёт модель целиком. Для деталей, скрытых в покое, просмотр открывает позу, в которой они видимы.

## Исходники и экспорт

- [skeleton.js](skeleton.js) содержит исходную геометрию, расчёты суставов и индивидуальные движения. Метки `part()` выделяют элементы, а `bone()` фиксирует оси звеньев для просмотра и экспорта. 
- [scene.js](scene.js) управляет временем, фазами движений, камерой, фоном, тенью, звездой и эффектами. [layers.js](layers.js) преобразует локальные координаты и рисует скелет.
- [model.svg](model.svg) содержит слои первого кадра покоя с метками `data-part`. [parts/](parts/) содержит 41 отдельный прозрачный SVG на общем холсте 512 × 512, включая звезду для подбора. В таблице ниже указан кадр, из которого взята каждая деталь. Эти SVG получены напрямую из исходных векторных фигур. Сцена берёт рисунок из кода, поэтому правки отдельных экспортированных файлов не меняют анимацию.
- [skeleton.svg](skeleton.svg) показывает опорную позу. Число звеньев в покое — 24. Положение осей взято из расчётов модели. Для цельных рисованных форм, например прядей и складок, оси служат ориентирами.
- [skeleton.json](skeleton.json) содержит опорную позу, список деталей и координаты всех 858 кадров. Это формат проекта. В `clips[action]` массивы `names` и `parents` задают звенья и их родителей. `frames[i][j]` содержит начало и конец звена j в кадре i в порядке `[x1,y1,x2,y2]`. Значение `null` отмечает отсутствующее звено. Отсчёт кадров начинается с нуля. Координаты отсчитываются от левого верхнего угла, ось Y направлена вниз. Для перехода из `viewBox` в пиксели умножьте значения на 512/460. Камера и отражение учтены.

## Сборка

Для повторной сборки нужны Node.js 24, npm и FFmpeg в PATH. Выполните в этой папке

```sh
npm install
npm run build
```

Готовые GIF появятся в `build/gifs/lucky/`, промежуточные кадры в `build/frames/lucky/`. Для сборки одного действия выполните `node render.js jump`. Полёт или шаг влево получается отражением вправо, поэтому сборка одного направления создаёт оба. После изменения исходного кода `npm run export` обновит модель, детали и скелет. Для обновления листов и таблиц привязок всех девяти героев запустите `node editor/sheets.cjs` из общей папки, установив зависимости в `ember/source`. Сохраните собственные правки экспортированных файлов перед повторным экспортом.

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
| Очки | [glasses](parts/glasses.svg) | `head` | idle | 0 |
| Лицо | [face](parts/face.svg) | `head` | idle | 0 |
| Кудри сзади | [hair-back](parts/hair-back.svg) | `hair-back` | idle | 0 |
| Кудри спереди | [hair-front](parts/hair-front.svg) | `hair-front` | idle | 0 |
| Ухо | [ear](parts/ear.svg) | `head` | idle | 0 |
| Глаз · Л | [eye-left](parts/eye-left.svg) | `head` | idle | 0 |
| Глаз · П | [eye-right](parts/eye-right.svg) | `head` | idle | 0 |
| Рот | [mouth](parts/mouth.svg) | `head` | idle | 0 |
| Румянец | [blush](parts/blush.svg) | `head` | idle | 0 |
| Шея | [neck](parts/neck.svg) | `torso` | idle | 0 |
| Борта куртки | [jacket-front](parts/jacket-front.svg) | `torso` | idle | 0 |
| Спинка куртки | [jacket-back](parts/jacket-back.svg) | `torso` | idle | 0 |
| Толстовка | [sweatshirt](parts/sweatshirt.svg) | `torso` | idle | 0 |
| Капюшон | [hood](parts/hood.svg) | `torso` | idle | 0 |
| Верх брюк | [pelvis](parts/pelvis.svg) | `torso` | idle | 0 |
| Воротник | [collar](parts/collar.svg) | `torso` | idle | 0 |
| Шнурок · Л | [drawstring-left](parts/drawstring-left.svg) | `drawstring-left` | idle | 0 |
| Шнурок · П | [drawstring-right](parts/drawstring-right.svg) | `drawstring-right` | idle | 0 |
| Карман · Л | [pocket-left](parts/pocket-left.svg) | `thigh-left` | idle | 0 |
| Карман · П | [pocket-right](parts/pocket-right.svg) | `thigh-right` | idle | 0 |
| Рукав · Л | [sleeve-left](parts/sleeve-left.svg) | `sleeve-left` | idle | 0 |
| Рукав · П | [sleeve-right](parts/sleeve-right.svg) | `sleeve-right` | idle | 0 |
| Предплечье · Л | [forearm-left](parts/forearm-left.svg) | `forearm-left` | idle | 0 |
| Предплечье · П | [forearm-right](parts/forearm-right.svg) | `forearm-right` | idle | 0 |
| Кулак · Л | [fist-left](parts/fist-left.svg) | `hand-left` | left | 0 |
| Кулак · П | [fist-right](parts/fist-right.svg) | `hand-right` | left | 0 |
| Рука в кармане · Л | [pocket-hand-left](parts/pocket-hand-left.svg) | `hand-left` | idle | 0 |
| Кисть жеста · Л | [thumbs-up-left](parts/thumbs-up-left.svg) | `hand-left` | dance | 0 |
| Кисть жеста · П | [thumbs-up-right](parts/thumbs-up-right.svg) | `hand-right` | idle | 0 |
| Большой палец · Л | [thumb-left](parts/thumb-left.svg) | `thumb-left` | dance | 0 |
| Большой палец · П | [thumb-right](parts/thumb-right.svg) | `thumb-right` | idle | 0 |
| Бедро · Л | [thigh-left](parts/thigh-left.svg) | `thigh-left` | idle | 0 |
| Бедро · П | [thigh-right](parts/thigh-right.svg) | `thigh-right` | idle | 0 |
| Голень · Л | [pants-left](parts/pants-left.svg) | `shin-left` | idle | 0 |
| Голень · П | [pants-right](parts/pants-right.svg) | `shin-right` | idle | 0 |
| Носок · Л | [sock-left](parts/sock-left.svg) | `shin-left` | idle | 0 |
| Носок · П | [sock-right](parts/sock-right.svg) | `shin-right` | idle | 0 |
| Кроссовок · Л | [shoe-left](parts/shoe-left.svg) | `shoe-left` | idle | 0 |
| Кроссовок · П | [shoe-right](parts/shoe-right.svg) | `shoe-right` | idle | 0 |
| Монета | [coin](parts/coin.svg) | `coin` | idle | 0 |
| Звезда для подбора | [pickup-star](parts/pickup-star.svg) | `star` | pickup | 72 |
