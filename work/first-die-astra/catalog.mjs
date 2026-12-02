import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ingredientsA,firstPrompt,filledPrompt,refinementPrompts} from './prompts.mjs';
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8'),sha=value=>createHash('sha256').update(value).digest('hex');
// One run per face of the first die on each earlier-model track, checked against the record before the viewer may
// show it: the shared one-shot, then that track's three passes, each built on the one before.
export function firstDieCatalog(){
 const protocol=JSON.parse(read('protocol.json')),record=(track,face,stage)=>protocol.artifacts.find(item=>item.track===track&&item.face===face&&item.stage===stage);
 const tracks={};
 for(const track of ['original','stronger']){
  tracks[track]=ingredientsA.map((name,face)=>{
   const shared=record('shared',face,1),html=read('runs/'+shared.file),fullPrompt=filledPrompt(face);
   if(!shared||shared.sha256!==sha(html)||shared.promptSha256!==sha(fullPrompt))throw Error('First-die snapshot mismatch: '+face);
   const steps=[{file:'first-die-'+shared.file,html,critique:'',prompt:firstPrompt(face),fullPrompt,ingredient:shared.ingredientPrompt,sha256:shared.sha256}];
   for(let stage=2;stage<=4;stage++){
    const item=record(track,face,stage),html=read('runs/'+item.file),critique=read('runs/'+item.file.replace(`-${stage}.html`,`-critique-${stage-1}.txt`)),prompt=refinementPrompts[track];
    if(!item||item.sha256!==sha(html)||item.critiqueSha256!==sha(critique)||item.promptSha256!==sha(prompt)||item.predecessorSha256!==steps.at(-1).sha256)throw Error('First-die snapshot mismatch: '+track+' '+item?.file);
    steps.push({file:'first-die-'+item.file,html,critique,prompt,fullPrompt:prompt,sha256:item.sha256});
   }
   return {id:'first-'+face,a:face,label:name,steps};
  });
 }
 return {tracks,protocol};
}
