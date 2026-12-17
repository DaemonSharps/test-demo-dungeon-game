# Девочка с заколкой · noir

В папке находятся исходники шести циклов. Рисунок строится из векторных слоёв, а повороты, изгибы и мимика вычисляются в JavaScript. Каждый проект работает самостоятельно.

[Раскладка деталей](parts-sheet.svg) · [Привязки](parts-map.json) · [Модель](model.svg) · [Схема скелета](skeleton.svg) · [Детали](parts/) · [Координаты](skeleton.json)

## Устройство модели

У скрещённых рук есть отдельные плечи, предплечья и кисти. Обе штанины разделены по коленям. Складки продолжаются под соседней деталью. Носки соединяют голени и ботинки. В прыжке и танце дальняя рука уходит за жакет. При наклоне за звездой героиня делает шаг в сторону. В покое девочка постукивает пальцами по рукаву и носком ботинка, глубоко вдыхает и опускает плечи.

На листе красным отмечены центры вращения, попадающие в область рисунка. Детали показаны в разном масштабе. Стороны соответствуют исходной позе на экране.

В `parts-map.json` для каждой детали указаны кости `chain`, конец привязки `anchor`, координаты сустава `pivot` и границы `bounds` в единицах сцены. Границы заданы как `[x,y,ширина,высота]`. Координаты `pivotPx` отсчитываются от верхнего левого угла обрезанного PNG при двух пикселях на единицу. Центр может лежать за пределами картинки, например у глаз, которые поворачиваются вместе с головой.

## Просмотр

Скачайте всю папку `source` и откройте `scene.html` в браузере. Интернет и сервер не нужны. Выберите действие, скорость и слой. Поставьте воспроизведение на паузу и листайте кадры стрелками. Панель позволяет сохранить текущий кадр как SVG и позу как JSON. Кнопка «Все слои» вернёт модель целиком. Для деталей, скрытых в покое, просмотр открывает позу, в которой они видимы.

## Исходники и экспорт

- [skeleton.js](skeleton.js) содержит исходную геометрию, расчёты суставов и индивидуальные движения. Метки `part()` выделяют элементы, а `bone()` фиксирует оси звеньев для просмотра и экспорта. 
- [scene.js](scene.js) управляет временем, фазами движений, камерой, фоном, тенью, звездой и эффектами. [layers.js](layers.js) преобразует локальные координаты и рисует скелет.
- [model.svg](model.svg) содержит слои первого кадра покоя с метками `data-part`. [parts/](parts/) содержит 41 отдельный прозрачный SVG на общем холсте 512 × 512, включая звезду для подбора. В таблице ниже указан кадр, из которого взята каждая деталь. Эти SVG получены напрямую из исходных векторных фигур. Сцена берёт рисунок из кода, поэтому правки отдельных экспортированных файлов не меняют анимацию.
- [skeleton.svg](skeleton.svg) показывает опорную позу. Число звеньев в покое — 22. Положение осей взято из расчётов модели. Для цельных рисованных форм, например прядей и складок, оси служат ориентирами.
- [skeleton.json](skeleton.json) содержит опорную позу, список деталей и координаты всех 858 кадров. Это формат проекта. В `clips[action]` массивы `names` и `parents` задают звенья и их родителей. `frames[i][j]` содержит начало и конец звена j в кадре i в порядке `[x1,y1,x2,y2]`. Значение `null` отмечает отсутствующее звено. Отсчёт кадров начинается с нуля. Координаты отсчитываются от левого верхнего угла, ось Y направлена вниз. Для перехода из `viewBox` в пиксели умножьте значения на 512/460. Камера и отражение учтены.

## Сборка

Для повторной сборки нужны Node.js 24, npm и FFmpeg в PATH. Выполните в этой папке

```sh
npm install
npm run build
```

Готовые GIF появятся в `build/gifs/noir/`, промежуточные кадры в `build/frames/noir/`. Для сборки одного действия выполните `node render.js jump`. Полёт или шаг влево получается отражением вправо, поэтому сборка одного направления создаёт оба. После изменения исходного кода `npm run export` обновит модель, детали и скелет. Для обновления листов и таблиц привязок всех девяти героев запустите `node editor/sheets.cjs` из общей папки, установив зависимости в `ember/source`. Сохраните собственные правки экспортированных файлов перед повторным экспортом.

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
| Лицо | [face](parts/face.svg) | `head` | idle | 0 |
| Волосы сзади | [hair-back](parts/hair-back.svg) | `head` | idle | 0 |
| Чёлка | [hair-bangs](parts/hair-bangs.svg) | `head` | idle | 0 |
| Боковая прядь | [hair-side](parts/hair-side.svg) | `hair-side` | idle | 0 |
| Ухо | [ear](parts/ear.svg) | `head` | idle | 0 |
| Заколка | [hairpin](parts/hairpin.svg) | `head` | idle | 0 |
| Верхняя лента | [ribbon-top](parts/ribbon-top.svg) | `ribbon-top` | idle | 0 |
| Нижняя лента | [ribbon-bottom](parts/ribbon-bottom.svg) | `ribbon-bottom` | idle | 0 |
| Глаз · Л | [eye-left](parts/eye-left.svg) | `head` | idle | 0 |
| Глаз · П | [eye-right](parts/eye-right.svg) | `head` | idle | 0 |
| Брови и нос | [brows-and-nose](parts/brows-and-nose.svg) | `head` | idle | 0 |
| Рот | [mouth](parts/mouth.svg) | `head` | idle | 0 |
| Шея | [neck](parts/neck.svg) | `torso` | idle | 0 |
| Рубашка | [shirt](parts/shirt.svg) | `torso` | idle | 0 |
| Пиджак | [jacket](parts/jacket.svg) | `torso` | idle | 0 |
| Пояс | [waist](parts/waist.svg) | `torso` | idle | 0 |
| Воротник | [collar](parts/collar.svg) | `torso` | idle | 0 |
| Лацканы | [lapels](parts/lapels.svg) | `torso` | idle | 0 |
| Галстук | [tie](parts/tie.svg) | `tie` | idle | 0 |
| Пуговицы | [buttons](parts/buttons.svg) | `torso` | idle | 0 |
| Плечо · Л | [arm-left](parts/arm-left.svg) | `arm-left` | left | 0 |
| Плечо · П | [arm-right](parts/arm-right.svg) | `arm-right` | left | 0 |
| Плечо у груди · Л | [folded-arm-left](parts/folded-arm-left.svg) | `arm-left` | idle | 0 |
| Плечо у груди · П | [folded-arm-right](parts/folded-arm-right.svg) | `arm-right` | idle | 0 |
| Предплечье · Л | [forearm-left](parts/forearm-left.svg) | `forearm-left` | left | 0 |
| Предплечье · П | [forearm-right](parts/forearm-right.svg) | `forearm-right` | left | 0 |
| Предплечье у груди · Л | [folded-sleeve-left](parts/folded-sleeve-left.svg) | `forearm-left` | idle | 0 |
| Предплечье у груди · П | [folded-sleeve-right](parts/folded-sleeve-right.svg) | `forearm-right` | idle | 0 |
| Кулак · Л | [hand-left](parts/hand-left.svg) | `hand-left` | left | 0 |
| Кулак · П | [hand-right](parts/hand-right.svg) | `hand-right` | left | 0 |
| Кисть у груди · Л | [folded-hand-left](parts/folded-hand-left.svg) | `hand-left` | idle | 0 |
| Кисть у груди · П | [folded-hand-right](parts/folded-hand-right.svg) | `hand-right` | idle | 0 |
| Бедро · Л | [thigh-left](parts/thigh-left.svg) | `thigh-left` | idle | 0 |
| Бедро · П | [thigh-right](parts/thigh-right.svg) | `thigh-right` | idle | 0 |
| Голень · Л | [trousers-left](parts/trousers-left.svg) | `shin-left` | idle | 0 |
| Голень · П | [trousers-right](parts/trousers-right.svg) | `shin-right` | idle | 0 |
| Носок · Л | [sock-left](parts/sock-left.svg) | `shin-left` | idle | 0 |
| Носок · П | [sock-right](parts/sock-right.svg) | `shin-right` | idle | 0 |
| Ботинок · Л | [boot-left](parts/boot-left.svg) | `boot-left` | idle | 0 |
| Ботинок · П | [boot-right](parts/boot-right.svg) | `boot-right` | idle | 0 |
| Звезда для подбора | [pickup-star](parts/pickup-star.svg) | `star` | pickup | 18 |
