import test from 'node:test';
import assert from 'node:assert/strict';
import { CafeState } from '../games/coffee-ritual/cafe-state.js';
import { DRINKS, drinkById } from '../games/coffee-ritual/recipes.js';

const near = (actual, expected, tolerance = 1e-8) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not close to ${expected}`);
const advance = (state, seconds, options) => { for (let i = 0; i < Math.ceil(seconds / .05); i++) state.update(.05, options); };
const heat = state => assert.equal(state.setMode('heat').ok, true);
const startCoffee = (state, cupDocked = true) => state.setMode('brew', { cupDocked });
const startSteam = (state, pitcherDocked = true) => state.setMode('steam', { pitcherDocked });
function readyMachine(state = new CafeState()) { state.togglePower(); advance(state, 3); return state; }
function prepareBasket(state) {
  heat(state);
  assert.equal(state.remove(), true);
  assert.equal(state.knock(), true);
  assert.equal(state.toggleGrinder(true).ok, true);
  advance(state, 2);
  if (state.grinding) state.toggleGrinder(true);
  assert.ok(state.transfer(.45) >= .28);
  assert.equal(state.press(.9), true);
  assert.equal(state.install(), true);
  assert.equal(state.lock(), true);
}
function brewBase(state, returnToHeat = true) {
  prepareBasket(state);
  assert.equal(startCoffee(state).ok, true);
  advance(state, 3);
  assert.equal(state.brewing, false);
  assert.equal(state.mode, 'brew', 'automatic portion limit does not move the dial');
  near(state.cupCoffee, .30);
  assert.equal(state.coffeeReady, true);
  assert.equal(state.cupRecipe, 'espresso');
  if (returnToHeat) heat(state);
}
function frothMilk(state, returnToHeat = true) {
  assert.equal(state.fillPitcher(true).ok, true);
  assert.equal(startSteam(state).ok, true);
  advance(state, 4.1, { pitcherDocked: true });
  assert.equal(state.froth, 1);
  assert.equal(state.steaming, false);
  assert.equal(state.mode, 'steam', 'automatic froth limit does not move the dial');
  if (returnToHeat) heat(state);
}

test('three recipes share one espresso base and contain separate additions', () => {
  assert.deepEqual(DRINKS.map(recipe => recipe.id), ['espresso', 'americano', 'cappuccino']);
  for (const recipe of DRINKS) {
    near(recipe.coffee, .30);
    near(recipe.total, recipe.coffee + recipe.water + recipe.milk + recipe.foam);
  }
  assert.deepEqual(DRINKS.map(recipe => recipe.water), [0, .42, 0]);
  assert.deepEqual(DRINKS.map(recipe => recipe.milk), [0, 0, .22]);
  assert.deepEqual(DRINKS.map(recipe => recipe.foam), [0, 0, .23]);
});

test('the physical dial has three modes and moves even when a start is rejected', () => {
  const state = new CafeState();
  assert.equal(state.mode, 'heat');
  assert.equal(state.cupRecipe, null);
  assert.equal(state.recipe.id, 'espresso');
  assert.equal(startCoffee(state).ok, false);
  assert.equal(state.mode, 'brew');
  assert.equal(startSteam(state).ok, false);
  assert.equal(state.mode, 'steam');
  for (const id of ['espresso', 'americano', 'cappuccino', 'unknown', '', null]) {
    assert.equal(state.setMode(id).ok, false, 'drink names cannot control the machine');
    assert.equal(state.mode, 'steam');
  }
  heat(state);
  assert.equal(state.mode, 'heat');
  assert.equal(state.chooseMode, undefined);
  assert.equal(state.toggleBrew, undefined);
  assert.equal(state.toggleSteam, undefined);
});

test('coffee start requires power, heat, a cup and a locked prepared filter', () => {
  const state = new CafeState();
  assert.equal(startCoffee(state).ok, false);
  state.togglePower();
  assert.equal(startCoffee(state).ok, false, 'cold machine');
  advance(state, 3);
  assert.equal(startCoffee(state).ok, false, 'no filter');
  prepareBasket(state);
  assert.equal(state.setMode('brew').ok, false, 'missing cup context cannot start the pump');
  assert.equal(startCoffee(state, false).ok, false);
  state.locked = false;
  assert.equal(startCoffee(state).ok, false);
  state.lock();
  assert.equal(startCoffee(state).ok, true, 'reselecting the same physical position retries the start');
  assert.equal(state.brewing, true);
});

test('the cup is unnamed before the first drop and dial changes cannot rename its contents', () => {
  const state = readyMachine(); prepareBasket(state);
  assert.equal(startCoffee(state).ok, true);
  assert.equal(state.cupRecipe, null, 'starting the pump does not commit a drink choice');
  state.update(.05);
  assert.equal(state.cupRecipe, 'espresso');
  assert.equal(startSteam(state).ok, false, 'the empty pitcher prevents steam');
  assert.equal(state.mode, 'steam');
  assert.equal(state.brewing, false);
  assert.equal(state.cupRecipe, 'espresso');
  heat(state);
  assert.equal(startCoffee(state).ok, true);
  advance(state, 3); heat(state);
  state.pourWater(.1);
  assert.equal(state.cupRecipe, 'americano');
  state.setMode('steam'); heat(state);
  assert.equal(state.cupRecipe, 'americano');
  assert.equal(state.targetFill, .30);
});

test('changing physical modes stops the old process before starting the new one', () => {
  const state = readyMachine(); prepareBasket(state); state.fillPitcher();
  assert.equal(startCoffee(state).ok, true);
  advance(state, .5);
  const coffee = state.cupCoffee;
  assert.equal(startSteam(state).ok, true);
  assert.equal(state.brewing, false);
  assert.equal(state.steaming, true);
  advance(state, .5);
  near(state.cupCoffee, coffee);
  const froth = state.froth;
  heat(state); advance(state, .5);
  assert.equal(state.brewing, false); assert.equal(state.steaming, false);
  near(state.cupCoffee, coffee); near(state.froth, froth);
  assert.equal(startCoffee(state).ok, true);
  assert.equal(state.steaming, false);
  advance(state, .5);
  assert.ok(state.cupCoffee > coffee); near(state.froth, froth);
});

test('the center position pauses coffee and right resumes to the fixed portion limit', () => {
  const state = readyMachine(); prepareBasket(state);
  assert.equal(startCoffee(state).ok, true);
  advance(state, .9); near(state.cupCoffee, .108);
  heat(state); advance(state, 1); near(state.cupCoffee, .108);
  assert.equal(state.canServe, false);
  assert.equal(startCoffee(state).ok, true);
  advance(state, 8); near(state.cupCoffee, .30);
  assert.equal(state.brewing, false); assert.equal(state.mode, 'brew');
  assert.equal(state.canServe, false, 'turn back to center before serving');
  assert.equal(startCoffee(state).ok, false, 'the game limits coffee to one espresso portion');
  heat(state); assert.equal(state.canServe, true);
});

test('cup pickup stops coffee, and docking alone does not restart it', () => {
  const state = readyMachine(); prepareBasket(state); startCoffee(state);
  advance(state, 1.1); const coffee = state.cupCoffee;
  state.update(.1, { cupDocked: false });
  assert.equal(state.brewing, false); assert.equal(state.mode, 'brew');
  advance(state, .5, { cupDocked: true }); near(state.cupCoffee, coffee);
  assert.equal(startCoffee(state).ok, true);
  advance(state, 3); near(state.cupCoffee, .30);
});

test('steam requires heat, milk and a docked pitcher; active steam prevents refill', () => {
  const state = new CafeState();
  assert.equal(state.fillPitcher(false).ok, false);
  assert.equal(startSteam(state).ok, false);
  state.togglePower(); state.fillPitcher();
  assert.equal(startSteam(state).ok, false, 'cold machine');
  advance(state, 3);
  assert.equal(state.setMode('steam').ok, false, 'pitcher context defaults to undocked');
  assert.equal(startSteam(state, false).ok, false);
  state.pitcherMilk = 0;
  assert.equal(startSteam(state).ok, false);
  state.fillPitcher();
  assert.equal(startSteam(state).ok, true);
  assert.equal(state.fillPitcher().ok, false);
  heat(state);
  assert.equal(state.fillPitcher().ok, true);
});

test('steam pauses at center and on pickup or power off without an automatic restart', () => {
  const state = readyMachine(); state.fillPitcher(); startSteam(state);
  advance(state, 1); near(state.froth, .25);
  heat(state); advance(state, 1); near(state.froth, .25);
  startSteam(state); advance(state, 1); near(state.froth, .5);
  state.update(.1, { pitcherDocked: false });
  assert.equal(state.steaming, false); assert.equal(state.mode, 'steam');
  advance(state, 1); near(state.froth, .5);
  assert.equal(startSteam(state).ok, true);
  state.togglePower();
  assert.equal(state.steaming, false); assert.equal(state.brewing, false);
  assert.equal(state.mode, 'steam');
  state.togglePower(); advance(state, 3); near(state.froth, .5);
  assert.equal(state.steaming, false);
  startSteam(state); advance(state, 3);
  near(state.froth, 1); assert.equal(state.steaming, false); assert.equal(state.mode, 'steam');
});

for (const recipe of DRINKS) {
  test(`${recipe.id}: make the same espresso, then determine the drink by additions`, () => {
    const state = readyMachine(); brewBase(state);
    assert.equal(state.cupRecipe, 'espresso');
    assert.equal(state.needsWater, false); assert.equal(state.needsMilk, false);
    assert.equal(state.canServe, true, 'the base is already a complete espresso');
    assert.equal(state.matchesOrder(recipe.id), recipe.id === 'espresso');
    if (recipe.water) {
      assert.equal(state.canPourWater, true);
      near(state.pourWater(10), recipe.water);
      assert.equal(state.canPourWater, false);
    }
    if (recipe.milk) {
      frothMilk(state);
      assert.equal(state.canPourMilk, true);
      near(state.pourMilk(10), recipe.milk + recipe.foam);
      assert.equal(state.canPourMilk, false);
    }
    assert.equal(state.cupRecipe, recipe.id);
    near(state.cupCoffee, .30); near(state.cupWater, recipe.water);
    near(state.cupMilk, recipe.milk); near(state.cupFoam, recipe.foam);
    near(state.cupFill, recipe.total); near(state.totalTargetFill, recipe.total);
    assert.equal(state.canServe, true); assert.equal(state.matchesOrder(recipe.id), true);
    assert.equal(state.claimCup(recipe.id), true); assert.equal(state.spent, true);
    assert.equal(state.canServe, false); assert.equal(state.canPourWater, false); assert.equal(state.canPourMilk, false);
  });
}

test('the first small addition immediately changes the drink and cannot pass as espresso', () => {
  const water = readyMachine(); brewBase(water);
  water.pourWater(.00001);
  assert.equal(water.cupRecipe, 'americano'); assert.equal(water.needsWater, true);
  assert.equal(water.canServe, false); assert.equal(water.matchesOrder('espresso'), false);
  const milk = readyMachine(); brewBase(milk); frothMilk(milk);
  milk.pourMilk(.00001);
  assert.equal(milk.cupRecipe, 'cappuccino'); assert.equal(milk.needsMilk, true);
  assert.equal(milk.canServe, false); assert.equal(milk.matchesOrder('espresso'), false);
});

test('water is an explicit addition that pauses, resumes and never exceeds the americano target', () => {
  const state = readyMachine(); brewBase(state);
  near(state.pourWater(.15), .15);
  assert.equal(state.cupRecipe, 'americano'); assert.equal(state.needsWater, true);
  assert.equal(state.canServe, false); assert.equal(state.claimCup('americano'), false);
  advance(state, 3); near(state.cupWater, .15);
  assert.equal(startCoffee(state).ok, false, 'coffee cannot be added after another ingredient');
  assert.equal(state.mode, 'brew'); assert.equal(state.canPourWater, false);
  assert.equal(state.pourWater(.1), 0);
  heat(state);
  near(state.pourWater(.10), .10); near(state.pourWater(9), .17);
  near(state.cupWater, .42); near(state.cupFill, .72);
  assert.equal(state.pourWater(.1), 0); assert.equal(state.needsWater, false); assert.equal(state.canServe, true);
});

test('milk pouring preserves its ratio and can resume after an empty pitcher is refilled and frothed', () => {
  const state = readyMachine(); brewBase(state); frothMilk(state);
  state.pitcherMilk = .17;
  near(state.pourMilk(.4), .17); near(state.cupMilk / state.cupFoam, .22 / .23);
  near(state.pitcherMilk, 0); assert.equal(state.needsMilk, true); assert.equal(state.canServe, false);
  assert.equal(state.pourMilk(.2), 0);
  frothMilk(state); state.pourMilk(.07); state.pourMilk(10);
  near(state.cupMilk, .22); near(state.cupFoam, .23); near(state.cupFill, .75);
  assert.equal(state.needsMilk, false); assert.equal(state.canServe, true); assert.equal(state.pourMilk(.1), 0);
});

test('raw milk cannot turn espresso into cappuccino', () => {
  const state = readyMachine(); brewBase(state); state.fillPitcher();
  assert.equal(state.canPourMilk, false); assert.equal(state.pourMilk(.1), 0);
  assert.equal(state.cupRecipe, 'espresso'); assert.equal(state.needsMilk, false);
  state.froth = .84;
  assert.equal(state.canPourMilk, false); assert.equal(state.pourMilk(.1), 0);
  state.froth = .85;
  assert.equal(state.canPourMilk, true); assert.ok(state.pourMilk(.1) > 0);
  assert.equal(state.cupRecipe, 'cappuccino');
});

test('automatic stops still require center before ingredients or serving', () => {
  const state = readyMachine(); brewBase(state, false);
  assert.equal(state.brewing, false); assert.equal(state.mode, 'brew');
  assert.equal(state.canServe, false); assert.equal(state.claimCup('espresso'), false);
  assert.equal(state.canPourWater, false); assert.equal(state.pourWater(.1), 0);
  assert.equal(startSteam(state).ok, false, 'even a rejected steam start physically moves the dial');
  assert.equal(state.mode, 'steam'); assert.equal(state.canServe, false); assert.equal(state.canPourWater, false);
  frothMilk(state, false);
  assert.equal(state.steaming, false); assert.equal(state.mode, 'steam');
  assert.equal(state.canPourMilk, false); assert.equal(state.pourMilk(.1), 0); assert.equal(state.canServe, false);
  heat(state);
  assert.equal(state.canPourWater, true); assert.equal(state.canPourMilk, true); assert.equal(state.canServe, true);
});

test('neither water nor frothed milk can be added to an empty or incomplete espresso', () => {
  const state = readyMachine(); frothMilk(state);
  assert.equal(state.canPourWater, false); assert.equal(state.canPourMilk, false);
  prepareBasket(state); startCoffee(state); advance(state, .5);
  assert.equal(state.pourWater(.1), 0); assert.equal(state.pourMilk(.1), 0);
  heat(state);
  assert.equal(state.coffeeReady, false); assert.equal(state.canPourWater, false); assert.equal(state.canPourMilk, false);
  assert.equal(state.needsWater, false); assert.equal(state.needsMilk, false);
  startCoffee(state); advance(state, 3); heat(state);
  assert.equal(state.canPourWater, true); assert.equal(state.canPourMilk, true);
});

test('opposite additions cannot mix the three supported recipes', () => {
  const water = readyMachine(); brewBase(water); frothMilk(water); water.pourWater(.1);
  assert.equal(water.canPourMilk, false); assert.equal(water.pourMilk(.1), 0);
  assert.equal(water.cupRecipe, 'americano'); assert.equal(water.cupMilk, 0); assert.equal(water.cupFoam, 0);
  const milk = readyMachine(); brewBase(milk); frothMilk(milk); milk.pourMilk(.1);
  assert.equal(milk.canPourWater, false); assert.equal(milk.pourWater(.1), 0);
  assert.equal(milk.cupRecipe, 'cappuccino'); assert.equal(milk.cupWater, 0);
});

test('orders affect claiming only and cannot commit or rename the cup', () => {
  const state = readyMachine(); brewBase(state);
  assert.equal(state.claimCup('americano'), false); assert.equal(state.claimCup('cappuccino'), false);
  assert.equal(state.cupRecipe, 'espresso'); assert.equal(state.canServe, true); assert.equal(state.spent, false);
  state.pourWater(1);
  assert.equal(state.claimCup('espresso'), false); assert.equal(state.claimCup('cappuccino'), false);
  assert.equal(state.cupClaimed, false); assert.equal(state.canServe, true);
  assert.equal(state.claimCup('americano'), true);
  assert.equal(state.pourWater(.1), 0); assert.equal(state.pourMilk(.1), 0);
});

test('discard stops coffee, clears every ingredient and requires the used puck to be emptied', () => {
  const state = readyMachine(); prepareBasket(state); startCoffee(state); advance(state, .7);
  state.discardCup();
  assert.equal(state.brewing, false); assert.equal(state.mode, 'brew'); assert.equal(state.spent, true);
  assert.equal(state.served, 0); assert.equal(state.cupRecipe, null); assert.equal(state.cupFill, 0);
  assert.equal(startCoffee(state).ok, false);
  brewBase(state); state.pourWater(.2); state.discardCup();
  assert.equal(state.cupRecipe, null); assert.equal(state.cupWater, 0); assert.equal(state.cupFill, 0);
  assert.equal(state.served, 0); assert.equal(state.spent, true);
});

test('six consecutive orders preserve cleaning, cup replacement and independent pitcher contents', () => {
  const state = readyMachine();
  const orders = ['espresso', 'americano', 'cappuccino', 'espresso', 'cappuccino', 'americano'];
  for (const [index, id] of orders.entries()) {
    brewBase(state);
    if (id === 'americano') state.pourWater(1);
    if (id === 'cappuccino') { frothMilk(state); state.pourMilk(1); }
    assert.equal(state.claimCup(id), true);
    const mounted = state.mounted, pitcher = state.pitcherMilk, froth = state.froth;
    state.newCup();
    assert.equal(state.served, index + 1); assert.equal(state.mode, 'heat');
    assert.equal(state.mounted, mounted); assert.equal(state.spent, true);
    assert.equal(state.cupRecipe, null); assert.equal(state.cupFill, 0);
    for (const field of ['cupCoffee', 'cupWater', 'cupMilk', 'cupFoam']) assert.equal(state[field], 0);
    near(state.pitcherMilk, pitcher); near(state.froth, froth);
    assert.equal(state.needsWater, false); assert.equal(state.needsMilk, false);
  }
});

test('invalid numbers cannot poison quantities or start incompatible modes', () => {
  const state = readyMachine();
  state.toggleGrinder(true); state.update(NaN); state.update(Infinity); state.update(-4);
  near(state.dose, 0); assert.equal(state.transfer(NaN), 0); assert.equal(state.press(NaN), false);
  state.toggleGrinder(true); brewBase(state); frothMilk(state);
  for (const bad of [NaN, Infinity, -Infinity, -.5, 0]) {
    assert.equal(state.pourWater(bad), 0); assert.equal(state.pourMilk(bad), 0);
  }
  assert.equal(state.cupRecipe, 'espresso'); near(state.cupFill, .30);
  assert.equal(state.setMode('americano').ok, false); assert.equal(state.mode, 'heat');
  assert.equal(drinkById('unknown'), null);
  for (const value of [state.heat, state.dose, state.basket, state.tamped, state.cupFill, state.froth]) assert.equal(Number.isFinite(value), true);
});

test('component readiness agrees with serving near the milk tolerance boundary', () => {
  const state = readyMachine(); brewBase(state);
  state.cupMilk = .22 - .009; state.cupFoam = .23 - .009;
  assert.equal(state.cupRecipe, 'cappuccino'); assert.equal(state.milkReady, true);
  assert.equal(state.needsMilk, false); assert.equal(state.canServe, true);
  state.cupCoffee = .30 - .012; state.cupMilk = .22 - .012; state.cupFoam = .23 - .012;
  assert.equal(state.coffeeReady, true); assert.equal(state.milkReady, true); assert.equal(state.canServe, true);
  state.cupMilk = .22 - .0121;
  assert.equal(state.milkReady, false); assert.equal(state.needsMilk, true); assert.equal(state.canServe, false);
});

test('component readiness agrees with serving near the water tolerance boundary', () => {
  const state = readyMachine(); brewBase(state);
  state.cupWater = .42 - .0121;
  assert.equal(state.cupRecipe, 'americano'); assert.equal(state.waterReady, false);
  assert.equal(state.needsWater, true); assert.equal(state.canServe, false);
  state.cupCoffee = .30 - .012; state.cupWater = .42 - .012;
  assert.equal(state.coffeeReady, true); assert.equal(state.waterReady, true);
  assert.equal(state.needsWater, false); assert.equal(state.canServe, true);
});

test('a manually stopped espresso at the tolerance boundary can receive frothed milk', () => {
  const state = readyMachine(); prepareBasket(state); startCoffee(state);
  advance(state, 2.4); // 2.4 seconds × .12 = .288 of the .30 coffee portion.
  assert.equal(state.brewing, true); heat(state); near(state.cupCoffee, .288);
  assert.equal(state.coffeeReady, true); assert.equal(state.cupRecipe, 'espresso');
  frothMilk(state); state.pourMilk(1);
  near(state.cupMilk, .22); near(state.cupFoam, .23);
  assert.equal(state.cupRecipe, 'cappuccino'); assert.equal(state.canServe, true);
  assert.equal(state.claimCup('cappuccino'), true);
});
