import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import vm from 'node:vm';
import {dataset,filledPrompt,ingredientPrompt,ingredientsA,refinementPrompts} from './prompts.mjs';
import {filledPrompt as pairPrompt,ingredientPrompt as pairIngredient} from '../simple-astra/prompts.mjs';
import {WRAPPER,REFINE_WRAPPER} from './wrapper.mjs';
import {firstDieCatalog} from './catalog.mjs';
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const original=JSON.parse(read('../simple-astra/protocol.json')),stronger=JSON.parse(read('../strong-astra/protocol.json'));
// Every saved page meets the same bar as the original runs: complete, self-contained, all supplied figures.
const files=readdirSync(new URL('runs/',import.meta.url)).filter(file=>file.endsWith('.html'));
for(const file of files){
 const html=read('runs/'+file);assert.ok(/<!doctype html>/i.test(html),file+': doctype');assert.ok(/<\/html>\s*$/i.test(html),file+': complete document');
 for(const script of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi))new vm.Script(script[1],{filename:file});
 assert.ok(!/<(?:script|img|link|iframe)\b[^>]*(?:src|href)=["'](?:https?:|\/\/)/i.test(html),file+': external resource');
 assert.ok(!/@import\b|\bfetch\s*\(|\bXMLHttpRequest\b|AudioContext|<audio\b/i.test(html),file+': external request or audio');
 assert.ok(/synthetic/i.test(html),file+': synthetic data label');
 const compact=html.replace(/,/g,'');
 for(const number of [12480,624,...dataset.daily.flatMap(row=>[row.visits,row.signups]),...dataset.sources.flatMap(row=>[row.visits,row.signups])])assert.ok(compact.includes(String(number)),file+': missing supplied figure '+number);
 for(const source of dataset.sources)assert.ok(new RegExp(source.name,'i').test(html),file+': missing source '+source.name);
}
// Only the tested sentences differ from the original study.
for(const a of ingredientsA.keys()){
 assert.equal(read(`runs/${a}-prompt.txt`),filledPrompt(a));
 assert.equal(filledPrompt(a).replace(ingredientPrompt(a),pairIngredient(a,0)),pairPrompt(a,0),'one-shot prompt differs only in its ingredient sentence: '+a);
}
assert.equal(refinementPrompts.original.replace('Develop the same ingredient','Develop the same two ingredients'),read('../simple-astra/refinement-prompt.txt'));
assert.equal(refinementPrompts.stronger.replace('so the ingredient shapes','so both ingredients shape'),stronger.prompt);
assert.equal(WRAPPER,original.firstWrapper);assert.equal(REFINE_WRAPPER,original.refinementWrapper);
for(const track of ['original','stronger'])assert.equal(read(`runs/${track}-refinement-prompt.txt`),refinementPrompts[track]);
// The record matches the files, and each pass was made from the one before.
const {tracks,protocol}=firstDieCatalog();
assert.equal(protocol.model,'gpt-6-astra');assert.equal(protocol.reasoningEffort,'xhigh');
assert.equal(protocol.artifacts.length,6+6*3*2,'six one-shots and three passes per face on two tracks');
for(const item of protocol.artifacts)assert.ok(item.codexThread&&item.started&&item.finished,item.file+': run receipt');
for(const track of ['original','stronger'])assert.equal(tracks[track].length,6);
console.log(`PASS: ${files.length} first-die pages; one-shots and both refinement tracks match their record.`);
