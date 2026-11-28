// Fictional shop prices for the cafe economy, not real retail prices.
const products=[
  {id:'water-5000',resource:'water',quantity:5000,label:'Питьевая вода',packLabel:'5 л',price:100,unitPrice:20,unitLabel:'л'},
  {id:'milk-250',resource:'milk',quantity:250,label:'Молоко',packLabel:'250 мл',price:35,unitPrice:14,unitLabel:'100 мл'},
  {id:'milk-500',resource:'milk',quantity:500,label:'Молоко',packLabel:'500 мл',price:60,unitPrice:12,unitLabel:'100 мл'},
  {id:'milk-1000',resource:'milk',quantity:1000,label:'Молоко',packLabel:'1 л',price:100,unitPrice:10,unitLabel:'100 мл'},
  {id:'beans-250',resource:'beans',quantity:250,label:'Кофейные зёрна',packLabel:'250 г',price:400,unitPrice:160,unitLabel:'100 г'},
  {id:'beans-500',resource:'beans',quantity:500,label:'Кофейные зёрна',packLabel:'500 г',price:700,unitPrice:140,unitLabel:'100 г'},
  {id:'beans-1000',resource:'beans',quantity:1000,label:'Кофейные зёрна',packLabel:'1 кг',price:1200,unitPrice:120,unitLabel:'100 г'}
];
export const SHOP_PRODUCTS=Object.freeze(products.map(product=>Object.freeze(product)));
const productMap=new Map(SHOP_PRODUCTS.map(product=>[product.id,product]));
export function productById(id){return typeof id==='string'?productMap.get(id)??null:null;}

// The checkout gets its prices and quantities from this catalogue, never from
// values supplied by the basket. Duplicate rows are combined before purchase.
export function quoteCart(cart){
  if(!Array.isArray(cart)||cart.length>1000)return null;
  const counts=new Map();
  let count=0;
  for(const entry of cart){
    if(!entry||typeof entry!=='object'||!productById(entry.id)||!Number.isSafeInteger(entry.quantity)||entry.quantity<=0)return null;
    count+=entry.quantity;
    if(!Number.isSafeInteger(count)||count>1000)return null;
    counts.set(entry.id,(counts.get(entry.id)??0)+entry.quantity);
  }
  const lines=[...counts].map(([id,count])=>{
    const product=productById(id);
    return {...product,count,total:product.price*count};
  });
  return {lines,total:lines.reduce((sum,line)=>sum+line.total,0),count};
}
