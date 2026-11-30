import {DRINKS} from './recipes.js?v=20261129-shifts';
import {SHIFT_RULES} from './cafe-shift.js?v=20261129-shop';

const number=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
const finite=value=>Number.isFinite(Number(value))?Number(value):0;
const money=value=>`${number.format(finite(value))} ₽`;
const cups=value=>{
  const count=Math.max(0,Math.floor(finite(value))),last=count%10,teen=count%100;
  const word=teen>=11&&teen<=14?'чашек':last===1?'чашка':last>=2&&last<=4?'чашки':'чашек';
  return `${count} ${word}`;
};
const quantity=(resource,value)=>{
  const amount=Math.max(0,finite(value));
  return resource==='beans'?`${number.format(amount)} г`:amount>=1000?`${number.format(amount/1000)} л`:`${number.format(amount)} мл`;
};
const duration=(seconds,roundUp=false)=>{
  const value=Math.max(0,roundUp?Math.ceil(finite(seconds)):Math.floor(finite(seconds)));
  return `${Math.floor(value/60)}:${String(value%60).padStart(2,'0')}`;
};
const resources=['beans','water','milk'];
const depleted={beans:'Закончились кофейные зёрна.',water:'Закончилась вода.',milk:'Закончилось молоко.'};

export function createShiftUI({onStart=()=>{},onContinue=()=>{},onEnd=()=>{},onShop=()=>{},documentRef=globalThis.document}={}){
  const overlay=documentRef?.getElementById('career-overlay');
  if(!overlay?.querySelector)return {render(){},dispose(){}};
  const get=id=>documentRef.getElementById(id),menu=get('career-menu'),results=get('career-results');
  const start=get('start-shift'),settings=get('settings-shift'),scene=get('scene'),timer=get('shift-timer');
  const listeners=[];let snapshot=null,previousPhase=null;
  function listen(target,type,handler){if(!target)return;target.addEventListener(type,handler);listeners.push(()=>target.removeEventListener(type,handler));}
  function text(id,value){const element=get(id);if(element&&element.textContent!==String(value))element.textContent=String(value);}
  function closeSettings(){if(get('quality-panel')?.hidden===false)get('quality-toggle')?.click?.();}
  listen(start,'click',()=>{if(snapshot?.phase==='menu'&&snapshot.canStart)onStart();});
  listen(get('shop-button'),'click',()=>{if(snapshot?.phase==='menu')onShop();});
  listen(get('continue-menu'),'click',()=>{if(snapshot?.phase==='results')onContinue();});
  listen(get('end-shift'),'click',()=>{if(snapshot?.phase==='shift'){closeSettings();onEnd();}});
  listen(overlay,'pointerdown',event=>event.stopPropagation());
  listen(overlay,'keydown',event=>event.stopPropagation());

  for(const drink of DRINKS)text(`price-${drink.id}`,money(drink.price));
  for(const key of resources)text(`rate-${key}`,money(SHIFT_RULES.resourceRates[key]*1000));
  text('rate-rent',money(SHIFT_RULES.rent));text('rate-electricity',money(SHIFT_RULES.electricityPerShift));

  function renderMenu(value){
    const totals=value.totals||{},stock=value.stock||{};
    text('career-balance',money(value.balance));text('career-sold',finite(totals.sold));
    text('career-revenue',money(totals.revenue));text('career-shifts',finite(totals.shifts));text('career-profit',money(totals.profit));
    for(const key of resources)text(`career-${key}`,quantity(key,stock[key]));
    start.disabled=!value.canStart;
    text('career-start-note',value.canStart?'Гость ждёт заказ 40 секунд. Правильный напиток приносит оплату.':'Для новой смены нужны зёрна, вода и молоко. Пополните запасы в магазине.');
    text('career-stock-note',finite(totals.purchaseSpent)>0?'Оплаченные покупки уже на складе. При открытии смены запасы не пополняются.':finite(totals.shifts)===0?'Стартовые запасы уже на месте. Остатки сохраняются между сменами.':'Это остатки после прошлых смен. Пополните их в магазине перед открытием.');
  }
  function renderShift(value){
    const shift=value.shift||{},stock=value.stock||{};
    const remaining=duration(shift.remaining,true);
    text('shift-timer',remaining);text('settings-shift-time',remaining);
    text('settings-shift-title',`Смена ${finite(shift.number)}`);
    text('settings-shift-sales',`${cups(shift.sold)} · ${money(shift.revenue)}`);
    for(const key of resources)text(`settings-${key}`,quantity(key,stock[key]));
  }
  function renderReport(value){
    const report=value.report||{},used=report.used||{},costs=report.costs||{},byDrink=report.byDrink||{};
    text('report-eyebrow',`СМЕНА ${finite(report.number)}`);
    const reason=report.reason==='resources'?(depleted[report.exhaustedResource]||'Запасы закончились.'):
      report.reason==='manual'?'Вы закрыли кофейню раньше. Всё использованное учтено.':
      report.reason==='interrupted'?'Смена прервалась. Сохранённые продажи и расходы учтены.':'Четыре минуты прошли. Время закрывать кофейню.';
    text('report-reason',reason);text('report-profit',money(report.profit));
    get('report-profit')?.setAttribute('data-result',finite(report.profit)<0?'negative':'positive');
    text('report-overview',`${cups(report.sold)} · ${duration(report.elapsed)} за стойкой`);
    for(const drink of DRINKS){const count=finite(byDrink[drink.id]);text(`sold-${drink.id}`,`${count} × ${money(drink.price)}`);text(`income-${drink.id}`,money(count*drink.price));}
    for(const key of resources){text(`used-${key}`,quantity(key,used[key]));text(`cost-${key}`,money(costs[key]));}
    text('cost-rent',money(costs.rent));text('cost-electricity',money(costs.electricity));
    text('report-revenue',money(report.revenue));text('report-expenses',money(report.expenses??costs.total));
    text('report-prepaid',money(report.prepaidCosts));
    text('report-cash-expenses',money(report.cashExpenses??report.expenses??costs.total));
    text('report-guests',`Не дождались: ${finite(report.lost)}. Ушли из-за неверного напитка: ${finite(report.wrong)}.`);
    text('report-balance',money(report.balanceAfter??value.balance));
  }
  return {
    render(value){
      if(!value)return;snapshot=value;
      const phase=['shift','results','shop'].includes(value.phase)?value.phase:'menu';
      const changed=phase!==previousPhase;
      const inScene=phase==='shift'||phase==='shop';
      overlay.hidden=inScene;menu.hidden=phase!=='menu';results.hidden=phase!=='results';
      if(settings)settings.hidden=phase!=='shift';
      if(timer)timer.hidden=phase!=='shift';
      overlay.setAttribute('data-phase',phase);
      if(scene){
        scene.setAttribute('aria-hidden',String(!inScene));
        if(inScene)scene.removeAttribute('inert');else scene.setAttribute('inert','');
        scene.setAttribute('aria-label',phase==='shop'?'Продуктовый магазин. На ПК ходьба — WASD, обзор — мышь, Esc освобождает курсор. На сенсорном экране — стик и свайп. Касса и выход находятся у входа.':'Интерактивная кофейня. Нажимайте на выключатели и перетаскивайте предметы. Подсказка задания — слева вверху. Нажмите M или выберите настенное меню, чтобы рассмотреть его вблизи.');
      }
      if(phase==='menu')renderMenu(value);else if(phase==='results')renderReport(value);else if(phase==='shift')renderShift(value);
      if(changed){
        closeSettings();
        if(!inScene){
          overlay.scrollTop=0;
          // Each bounded panel owns its scroll; returning to it starts at the top.
          (phase==='results'?results:menu).scrollTop=0;
          get(phase==='results'?'report-title':'career-title')?.focus({preventScroll:true});
        }
        previousPhase=phase;
      }
    },
    dispose(){for(const remove of listeners)remove();overlay.hidden=true;if(settings)settings.hidden=true;if(timer)timer.hidden=true;if(scene){scene.removeAttribute('inert');scene.removeAttribute('aria-hidden');}}
  };
}
