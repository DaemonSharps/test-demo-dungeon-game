/* Recipe volumes are game-space fractions of a cup, not millilitres or brewing advice. */
export const DRINKS = Object.freeze([
  { id: 'espresso', label: 'Эспрессо', price: 200, coffee: .30, water: 0, milk: 0, foam: 0, hint: 'Чистый эспрессо', color: '#8d572c' },
  { id: 'americano', label: 'Американо', price: 250, coffee: .30, water: .42, milk: 0, foam: 0, hint: 'Эспрессо и отдельно добавленная вода', color: '#80512e' },
  { id: 'cappuccino', label: 'Капучино', price: 350, coffee: .30, water: 0, milk: .22, foam: .23, hint: 'Эспрессо и вспененное паром молоко', color: '#c6a77a' }
].map(drink => Object.freeze({ ...drink, total: drink.coffee + drink.water + drink.milk + drink.foam })));

export function drinkById(id) {
  return DRINKS.find(drink => drink.id === id) ?? null;
}
