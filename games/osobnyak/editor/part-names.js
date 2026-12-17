;(function(){
'use strict'
// Drawing layers are independent of bone IDs. A single joint can move several drawings.
const common = {
  head:'Голова', face:'Лицо', eye:'Глаз', brows:'Брови', mouth:'Рот', grin:'Улыбка',
  cheek:'Щека', blush:'Румянец', ear:'Ухо', neck:'Шея', body:'Тело', torso:'Корпус',
  hair:'Волосы', 'hair-back':'Волосы сзади', 'hair-front':'Волосы спереди',
  'hair-bangs':'Чёлка', 'hair-side':'Боковая прядь', 'hair-curl':'Локон',
  arm:'Плечо', forearm:'Предплечье', hand:'Кисть', palm:'Ладонь', fist:'Кулак', paw:'Лапка',
  leg:'Нога', shin:'Голень', boot:'Ботинок', shoe:'Кроссовок', slipper:'Туфелька',
  sleeve:'Рукав', cuff:'Манжета', jacket:'Куртка', pocket:'Карман', collar:'Воротник',
  drawcord:'Шнурок', drawstring:'Шнурок', hood:'Капюшон', hoodie:'Толстовка',
  buttons:'Пуговицы', waist:'Пояс', pelvis:'Верх брюк', pants:'Штанина', trousers:'Штанина',
  shirt:'Рубашка', shorts:'Шорты', skirt:'Юбка', stitches:'Стежки', crown:'Корона',
  tail:'Хвост', 'tail-flight':'Хвост в полёте', 'pickup-star':'Звезда для подбора'
}
const specific = {
  ember:{
    head:'Голова-пламя', crown:'Корона на груди', waistband:'Резинка по низу',
    pocket:'Карман худи', grin:'Улыбка с клыком'
  },
  noir:{
    jacket:'Пиджак', 'brows-and-nose':'Брови и нос', hairpin:'Заколка', tie:'Галстук',
    lapels:'Лацканы', 'ribbon-top':'Верхняя лента', 'ribbon-bottom':'Нижняя лента',
    'folded-arm':'Согнутая рука', 'folded-sleeve':'Согнутый рукав',
    'folded-hand':'Кисть у груди', hand:'Кулак'
  },
  patch:{
    face:'Мордочка', 'eye-left':'Глаз-крестик', 'eye-right':'Глаз-пуговица',
    shirt:'Футболка', 'shirt-emblem':'Звезда на груди', waist:'Пояс шорт', grin:'Зубастая улыбка'
  },
  ace:{
    shirt:'Футболка', jacket:'Борт куртки', spade:'Пика на рукаве', boot:'Кроссовок',
    'hair-temple':'Прядь у виска', 'hair-locks':'Длинные пряди', 'hair-tuft':'Вихор',
    'pointing-hand':'Палец вперёд', hand:'Сжатая кисть'
  },
  luna:{
    antenna:'Усик', wing:'Крыло', bow:'Бант', ribbon:'Лента банта',
    underskirt:'Нижняя юбка', collar:'Меховой воротник', arm:'Лапка', face:'Голова'
  },
  lock:{
    horn:'Рожок', teardrop:'Капля пота', vest:'Жилет', patch:'Нашивка',
    zipper:'Молния', hand:'Кулак', key:'Золотой ключ'
  },
  anchor:{
    head:'Тканевая голова', shirt:'Майка', button:'Глаз-пуговица', knot:'Узелок',
    loop:'Петля', 'loop-middle':'Средняя петля', anchor:'Якорь на груди', hand:'Кулак'
  },
  echo:{
    hair:'Боковая прядь', headband:'Дужка наушников', headphone:'Наушник',
    fringe:'Чёлка', sweater:'Свитер', collar:'Ворот свитера', yawn:'Зевок',
    'sleeve-star':'Звезда на рукаве'
  },
  lucky:{
    'jacket-back':'Спинка куртки', 'jacket-front':'Борта куртки', sweatshirt:'Толстовка',
    'hair-back':'Кудри сзади', 'hair-front':'Кудри спереди', glasses:'Очки', coin:'Монета',
    'thumbs-up':'Палец вверх', 'pocket-hand':'Рука в кармане'
  }
}
function lookup(table, key){
  return table && Object.hasOwn(table, key) ? table[key] : undefined
}
globalThis.partName = (heroId, partId) => {
  const id = String(partId ?? '').trim()
  const suffix = id.match(/-(left|right)$/)?.[1]
  const side = suffix === 'left' ? ' · Л' : suffix === 'right' ? ' · П' : ''
  const base = id.replace(/-(left|right)$/, '')
  const hero = lookup(specific, heroId)
  const label = lookup(hero, id) || lookup(hero, base) || lookup(common, base)
  return (label || (base ? 'Слой «'+base.replace(/[-_]+/g,' ')+'»' : 'Слой')) + side
}
})()
