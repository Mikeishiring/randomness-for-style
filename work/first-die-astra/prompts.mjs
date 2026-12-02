// Follow-up to the recorded experiment: one first result per face of the first die, so the first throw can
// add one ingredient on its own. Everything but the ingredient sentence is the original prompt, byte for byte.
import {dataset,basePrompt,ingredientsA,simplicityPrompt} from '../simple-astra/prompts.mjs';
export {dataset,basePrompt,ingredientsA,simplicityPrompt};
export const ingredientPrompt=a=>`Turn ${ingredientsA[a]} into a distinct visual identity.`;
export const firstPrompt=a=>[basePrompt,ingredientPrompt(a),simplicityPrompt].join('\n\n');
export const filledPrompt=a=>firstPrompt(a)+'\n\nSynthetic data:\n'+JSON.stringify(dataset,null,2);
// The refinement prompts of both earlier-model tracks, with the two-ingredient phrase made singular.
import {refinementPrompt as originalRefinement} from '../simple-astra/prompts.mjs';
const strongerProtocol=JSON.parse((await import('node:fs')).readFileSync(new URL('../strong-astra/protocol.json',import.meta.url),'utf8'));
const swap=(text,from,to)=>{if(text.split(from).length!==2)throw Error('Refinement phrase not found: '+from);return text.replace(from,to);};
export const refinementPrompts={
 original:swap(originalRefinement,'Develop the same two ingredients','Develop the same ingredient'),
 stronger:swap(strongerProtocol.prompt,'so both ingredients shape','so the ingredient shapes')
};
