import {readFileSync} from 'node:fs';
import {readCustomerAsset} from '../games/coffee-ritual/customer-asset.js';

const bytes = readFileSync(new URL('../games/coffee-ritual/assets/characters.glb',import.meta.url));
const buffer = bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
export const characterPack = readCustomerAsset(buffer);
// Node exercises the actual mesh data. Embedded image decoding is done by the browser.
export const customerAsset = {...characterPack,images:characterPack.images.map(()=>({width:1,height:1}))};
export const texturePixels = ()=>({data:new Uint8ClampedArray([160,112,80,255])});
export function answerVisitorExercise(visitors) {
  const exercise=visitors.exercise;
  if(!exercise)return;
  for(const index of exercise.correct)if(!exercise.selected.includes(index))visitors.selectExerciseOption(index);
  visitors.submitExercise();
}
