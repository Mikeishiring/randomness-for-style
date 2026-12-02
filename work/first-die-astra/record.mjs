// Records the first-die follow-up once: every saved one-shot and refinement with its hash, its predecessor's hash,
// the prompt it answered, and the run receipt from the Codex logs. Refuses to overwrite an existing record: the
// saved results are never regenerated or edited.
import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';import {fileURLToPath} from 'node:url';
import {ingredientsA,filledPrompt,ingredientPrompt,refinementPrompts} from './prompts.mjs';
import {WRAPPER,REFINE_WRAPPER,RESTORE} from './wrapper.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),sha=value=>createHash('sha256').update(value).digest('hex');
const read=file=>fs.readFileSync(path.join(here,file),'utf8'),json=file=>JSON.parse(read(file));
const target=path.join(here,'protocol.json');
if(fs.existsSync(target))throw Error('protocol.json already exists; the record is written once.');
const receipt=label=>{
 const run=json(`logs/${label}-run.json`),events=read(`logs/${label}-events.jsonl`).trim().split('\n').map(line=>JSON.parse(line));
 if(run.exitCode!==0)throw Error('Run did not finish cleanly: '+label);
 return {codexThread:run.thread??events.find(event=>event.type==='thread.started')?.thread_id??null,started:run.started,finished:run.finished,usage:events.find(event=>event.type==='turn.completed')?.usage??null};
};
const artifacts=[],restores=[];
for(const [a,name] of ingredientsA.entries()){
 const prompt=read(`runs/${a}-prompt.txt`);if(prompt!==filledPrompt(a))throw Error('Prompt file changed: '+a);
 const first=read(`runs/${a}-1.html`),firstRun=json(`logs/${a}-run.json`);
 artifacts.push({track:'shared',face:a,ingredient:name,ingredientPrompt:ingredientPrompt(a),stage:1,file:`${a}-1.html`,sha256:sha(first),promptSha256:sha(prompt),predecessorSha256:null,...receipt(String(a)),model:firstRun.model,effort:firstRun.effort});
 for(const track of ['original','stronger']){
  const p=track==='original'?'':'stronger-',refinement=read(`runs/${track}-refinement-prompt.txt`);
  if(refinement!==refinementPrompts[track])throw Error('Refinement prompt changed: '+track);
  if(track==='stronger')restores.push({face:a,...receipt(`stronger-${a}-restore`)});
  let predecessor=sha(first);
  for(let stage=2;stage<=4;stage++){
   const file=`${p}${a}-${stage}.html`,html=read('runs/'+file),critique=read(`runs/${p}${a}-critique-${stage-1}.txt`);
   artifacts.push({track,face:a,ingredient:name,stage,file,sha256:sha(html),promptSha256:sha(refinement),predecessorSha256:predecessor,critiqueSha256:sha(critique),...receipt(`${p||'original-'}${a}-pass-${stage-1}`)});
   predecessor=sha(html);
  }
 }
}
const interrupted=fs.readdirSync(path.join(here,'logs')).filter(file=>file.startsWith('interrupted-')&&file.endsWith('-events.jsonl')).map(file=>file.replace(/^interrupted-|-events\.jsonl$/g,''));
const protocol={
 model:'gpt-6-astra',
 reasoningEffort:'xhigh',
 date:artifacts[0].started.slice(0,10),
 datasetSha256:'27cefa1fcde0e1cf982d631e3c4e72eb090df1db97d1fbbc2414fe14ab28bfab',
 purpose:'A follow-up to the recorded experiment, made so the first die can add one ingredient on its own. Not part of the original 36 pairs or their refinements, and never counted with them.',
 setup:'gpt-6-astra at xhigh reasoning through the Codex CLI, the model and setting of the original runs. One fresh context per face for the one-shot. The prompt is the original one-shot prompt byte for byte except the ingredient sentence, which names one ingredient instead of two. Original track: three sequential refinements continue in each face\'s own one-shot context with the original refinement prompt. Stronger track: a fresh context receives only the filled prompt and the saved one-shot, then three sequential refinements with the stronger refinement prompt, as the stronger track did for the pairs. In both refinement prompts the phrase naming two ingredients is made singular and nothing else changes. Original wrappers unchanged. No reruns, selection or manual edits.',
 changedSentences:{
  oneShot:{original:'Combine {A} and {B} into a distinct visual identity.',followUp:'Turn {A} into a distinct visual identity.'},
  originalRefinement:{original:'Develop the same two ingredients',followUp:'Develop the same ingredient'},
  strongerRefinement:{original:'so both ingredients shape',followUp:'so the ingredient shapes'}
 },
 refinementPrompts,
 firstWrapper:WRAPPER,refinementWrapper:REFINE_WRAPPER,
 restoreMessage:RESTORE,restoreNote:'The original stronger runs restored context the same way, but their exact restore message was not kept; this one is recorded.',
 restores,
 interruptions:{runs:interrupted,note:'Runs stopped before they saved anything, then run again. Motorsport and Deep-sea one-shots were stopped in their first attempt and rerun in fresh contexts. Weather\'s third original-track pass was stopped mid-turn by a time limit on the runner; the rerun continued in the same context, so that context also holds the stopped attempt.'},
 limits:'Made a month after the original runs, with the same model name and setting; the service behind it may have changed. One trajectory per face per track.',
 artifacts
};
fs.writeFileSync(target,JSON.stringify(protocol,null,1)+'\n');
console.log('Recorded '+artifacts.length+' results.');
