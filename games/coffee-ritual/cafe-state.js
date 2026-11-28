/* Physical preparation state. The optional resource callback is supplied by the
   shift ledger; transfers and discards never charge ingredients a second time. */
import { drinkById } from './recipes.js?v=20261129-shifts';

const EPSILON = 1e-8;
const RECIPE_TOLERANCE = .012;
const MACHINE_MODES = ['heat', 'brew', 'steam'];
const ESPRESSO = drinkById('espresso');
const AMERICANO = drinkById('americano');
const CAPPUCCINO = drinkById('cappuccino');
const clamp = (value, min = 0, max = 1) => Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;
const positive = value => Number.isFinite(value) && value > 0 ? value : 0;
const close = (value, target) => Number.isFinite(value) && Math.abs(value - target) <= RECIPE_TOLERANCE + EPSILON;

// Game-balance quantities, independent of the cup's visual coordinate fractions.
export const RESOURCE_USE = Object.freeze({doseBeans:18,espressoWater:40,americanoWater:120,pitcherMilk:300,steamWater:5});

export class CafeState {
  constructor({consume} = {}) {
    this._consume = typeof consume === 'function' ? consume : null;
    this.reset();
  }

  reset() {
    this.power = false;
    this.heat = 0;
    this.mode = 'heat';
    this.grinding = false;
    this.dose = 0;
    this.basket = 0;
    this.tamped = 0;
    this.mounted = false;
    this.locked = false;
    this.spent = false;
    this.brewing = false;
    this.cupCoffee = 0;
    this.cupWater = 0;
    this.cupMilk = 0;
    this.cupFoam = 0;
    this.cupClaimed = false;
    this.served = 0;
    this.pitcherMilk = 0;
    this.froth = 0;
    this.steaming = false;
    return this;
  }

  takeResource(resource, quantity) {
    quantity = positive(quantity);
    if (!quantity) return 0;
    return this._consume ? clamp(this._consume(resource, quantity), 0, quantity) : quantity;
  }

  togglePower() {
    this.power = !this.power;
    if (!this.power) {
      this.heat = 0;
      this.brewing = false;
      this.steaming = false;
    }
    return this.power;
  }

  setMode(mode, { cupDocked = false, pitcherDocked = false } = {}) {
    if (!MACHINE_MODES.includes(mode)) return { ok: false, message: 'У ручки три положения: нагрев, кофе и пар' };
    // The physical dial moves even when the selected operation cannot start.
    // Only an explicit selection starts a process; update() never restarts it.
    this.mode = mode;
    this.brewing = false;
    this.steaming = false;
    if (mode === 'heat') return { ok: true };
    if (!this.power) return { ok: false, message: 'Сначала включи кофемашину' };
    if (this.heat < 1) return { ok: false, message: 'Пусть машинка немного нагреется' };

    if (mode === 'brew') {
      if (!cupDocked || this.cupClaimed) return { ok: false, message: 'Поставь чашку под рожок' };
      if (this.cupWater > 0 || this.cupMilk > 0 || this.cupFoam > 0) return { ok: false, message: 'В чашке уже есть добавки — верни ручку в центр' };
      if (this.cupCoffee >= this.targetFill - EPSILON) return { ok: false, message: 'Порция эспрессо готова — верни ручку в центр' };
      if (!this.mounted || !this.locked) return { ok: false, message: 'Вставь рожок и поверни его ручку вправо' };
      if (this.spent) return { ok: false, message: 'Освободи рожок от использованного кофе' };
      if (this.basket < .28 || this.tamped < .86) return { ok: false, message: 'Наполни рожок и утрамбуй кофе' };
      this.brewing = true;
      return { ok: true };
    }

    if (this.pitcherMilk <= EPSILON) return { ok: false, message: 'Сначала налей молоко в питчер' };
    if (!pitcherDocked) return { ok: false, message: 'Поднеси питчер под трубку пара' };
    if (this.froth >= 1 - EPSILON) return { ok: false, message: 'Молоко уже взбито — верни ручку в центр' };
    this.steaming = true;
    return { ok: true };
  }

  toggleGrinder(docked) {
    if (this.grinding) { this.grinding = false; return { ok: true }; }
    if (!docked) return { ok: false, message: 'Верни чашу на кофемолку' };
    if (this.dose >= .98) return { ok: false, message: 'Чаша уже наполнена' };
    this.grinding = true;
    return { ok: true };
  }

  transfer(amount) {
    if (this.spent || this.mounted || this.basket >= 1) return 0;
    const moved = Math.min(positive(amount), clamp(this.dose), 1 - clamp(this.basket));
    this.dose = clamp(this.dose - moved);
    this.basket = clamp(this.basket + moved);
    if (moved > 0) this.tamped = 0;
    return moved;
  }

  emptyDose() {
    const discarded = this.dose;
    this.grinding = false;
    this.dose = 0;
    return discarded;
  }

  press(depth) {
    if (!Number.isFinite(depth) || this.basket < .28 || this.spent || this.mounted) return false;
    this.tamped = Math.max(clamp(this.tamped), clamp(depth));
    return this.tamped >= .86;
  }

  install() {
    if (this.spent || this.basket < .28 || this.tamped < .86) return false;
    this.mounted = true;
    this.locked = false;
    return true;
  }

  lock() {
    if (!this.mounted) return false;
    this.locked = true;
    return true;
  }

  remove() {
    if (this.brewing) return false;
    this.mounted = false;
    this.locked = false;
    return true;
  }

  knock() {
    if (this.mounted || this.brewing) return false;
    this.basket = 0;
    this.tamped = 0;
    this.spent = false;
    return true;
  }

  get cupRecipe() {
    const water = this.cupWater > 0;
    const milk = this.cupMilk > 0 || this.cupFoam > 0;
    if (water && milk) return null; // Public pouring methods prevent incompatible additions.
    if (water) return 'americano';
    if (milk) return 'cappuccino';
    return this.cupCoffee > 0 ? 'espresso' : null;
  }

  get recipe() { return drinkById(this.cupRecipe) ?? ESPRESSO; }
  // The dial controls the machine. Ingredients alone determine the drink in the cup.
  get targetFill() { return ESPRESSO.coffee; }
  get totalTargetFill() { return this.recipe.total; }
  get cupFill() { return this.cupCoffee + this.cupWater + this.cupMilk + this.cupFoam; }
  get coffeeReady() { return close(this.cupCoffee, this.targetFill); }
  get waterReady() { return close(this.cupWater, this.recipe.water); }
  get needsWater() { return this.cupWater > 0 && !this.waterReady; }
  get milkReady() { return close(this.cupMilk, this.recipe.milk) && close(this.cupFoam, this.recipe.foam); }
  get needsMilk() { return (this.cupMilk > 0 || this.cupFoam > 0) && !this.milkReady; }
  get foamReady() { return this.pitcherMilk > EPSILON && this.froth >= .85; }
  get canPourWater() {
    return this.coffeeReady && this.mode === 'heat' && !this.brewing && !this.steaming && !this.cupClaimed
      && this.cupMilk === 0 && this.cupFoam === 0 && this.cupWater < AMERICANO.water - EPSILON;
  }
  get canPourMilk() {
    return this.coffeeReady && this.mode === 'heat' && !this.brewing && !this.steaming && !this.cupClaimed
      && this.foamReady && this.cupWater === 0
      && this.cupMilk < CAPPUCCINO.milk - EPSILON && this.cupFoam < CAPPUCCINO.foam - EPSILON;
  }
  get canServe() {
    // Completion uses the same per-component tolerance as the preparation hints.
    // An extra total-volume test would make individually ready ingredients unservable.
    return this.mode === 'heat' && this.cupRecipe !== null && this.coffeeReady && this.waterReady && this.milkReady
      && !this.brewing && !this.steaming && !this.cupClaimed;
  }

  matchesOrder(id) { return this.canServe && this.cupRecipe === id; }

  pourWater(amount) {
    if (!this.canPourWater) return 0;
    const requested = Math.min(positive(amount), Math.max(0, AMERICANO.water - this.cupWater));
    const moved = this.takeResource('water', requested * RESOURCE_USE.americanoWater / AMERICANO.water) * AMERICANO.water / RESOURCE_USE.americanoWater;
    if (moved <= EPSILON) return 0;
    this.cupWater = Math.min(AMERICANO.water, this.cupWater + moved);
    return moved;
  }

  fillPitcher(docked = true) {
    if (!docked) return { ok: false, message: 'Поставь питчер на место, чтобы налить молоко' };
    if (this.steaming) return { ok: false, message: 'Сначала останови пар' };
    const requested = 1 - clamp(this.pitcherMilk);
    if (requested <= EPSILON) return {ok:true,addedMl:0};
    const addedMl = this.takeResource('milk', requested * RESOURCE_USE.pitcherMilk);
    if (addedMl <= EPSILON) return {ok:false,message:'Молоко закончилось'};
    this.pitcherMilk = clamp(this.pitcherMilk + addedMl / RESOURCE_USE.pitcherMilk);
    this.froth = 0;
    return { ok: true, addedMl };
  }

  pourMilk(amount) {
    if (!this.canPourMilk) return 0;
    const recipe = CAPPUCCINO;
    const milkAndFoam = recipe.milk + recipe.foam;
    const milkRatio = recipe.milk / milkAndFoam;
    const foamRatio = recipe.foam / milkAndFoam;
    const milkRoom = Math.max(0, recipe.milk - this.cupMilk);
    const foamRoom = Math.max(0, recipe.foam - this.cupFoam);
    const available = Math.min(
      clamp(this.pitcherMilk),
      milkRatio > 0 ? milkRoom / milkRatio : Infinity,
      foamRatio > 0 ? foamRoom / foamRatio : Infinity
    );
    const moved = Math.min(positive(amount), available);
    if (moved <= EPSILON) return 0;
    this.cupMilk = Math.min(recipe.milk, this.cupMilk + moved * milkRatio);
    this.cupFoam = Math.min(recipe.foam, this.cupFoam + moved * foamRatio);
    this.pitcherMilk = clamp(this.pitcherMilk - moved);
    return moved;
  }

  claimCup(orderId) {
    if (!this.canServe || (orderId !== undefined && orderId !== this.cupRecipe)) return false;
    this.cupClaimed = true;
    this.spent = true;
    return true;
  }

  newCup() {
    this.brewing = false;
    this.cupCoffee = 0;
    this.cupWater = 0;
    this.cupMilk = 0;
    this.cupFoam = 0;
    this.cupClaimed = false;
    this.served++;
  }

  discardCup() {
    if (this.cupCoffee > EPSILON) this.spent = true;
    this.brewing = false;
    this.cupCoffee = 0;
    this.cupWater = 0;
    this.cupMilk = 0;
    this.cupFoam = 0;
    this.cupClaimed = false;
  }

  update(dt, { doseDocked = true, cupDocked = true, pitcherDocked = true } = {}) {
    dt = clamp(dt, 0, .1);
    if (this.power) this.heat = clamp(this.heat + dt * .45);
    if (this.grinding) {
      if (!doseDocked || this.dose >= 1) this.grinding = false;
      else {
        const requested = Math.min(dt * .25, 1 - this.dose);
        const added = this.takeResource('beans', requested * RESOURCE_USE.doseBeans) / RESOURCE_USE.doseBeans;
        this.dose = clamp(this.dose + added);
        if (added + EPSILON < requested || this.dose >= 1 - EPSILON) this.grinding = false;
      }
    }
    if (this.brewing) {
      if (this.mode !== 'brew' || !cupDocked || !this.power || this.heat < 1 || !this.mounted || !this.locked || this.steaming || this.cupClaimed) this.brewing = false;
      else {
        const requested = Math.min(dt * .12, this.targetFill - this.cupCoffee);
        const added = this.takeResource('water', requested * RESOURCE_USE.espressoWater / this.targetFill) * this.targetFill / RESOURCE_USE.espressoWater;
        this.cupCoffee = clamp(this.cupCoffee + added, 0, this.targetFill);
        if (added + EPSILON < requested || this.cupCoffee >= this.targetFill - EPSILON) this.brewing = false;
      }
    }
    if (this.steaming) {
      if (this.mode !== 'steam' || !pitcherDocked || !this.power || this.heat < 1 || this.brewing || this.pitcherMilk <= EPSILON) this.steaming = false;
      else {
        const requested = Math.min(dt * .25, 1 - this.froth);
        const added = this.takeResource('water', requested * RESOURCE_USE.steamWater) / RESOURCE_USE.steamWater;
        this.froth = clamp(this.froth + added);
        if (added + EPSILON < requested) this.steaming = false;
        if (this.froth >= 1 - EPSILON) { this.froth = 1; this.steaming = false; }
      }
    }
  }
}
