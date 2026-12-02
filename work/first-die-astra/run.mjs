// Generates the six first-die results in fresh Codex contexts on the original model and reasoning setting.
// Writes each prompt file, then asks Codex to read it and save its first HTML. Never overwrites a saved result.
// Usage: node work/first-die-astra/run.mjs <path to codex.exe> [faces, e.g. 0,1,2]
import fs from 'node:fs';import path from 'node:path';import {spawn} from 'node:child_process';import {fileURLToPath} from 'node:url';
import {ingredientsA,filledPrompt} from './prompts.mjs';
import {WRAPPER} from './wrapper.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),runs=path.join(here,'runs'),logs=path.join(here,'logs');
const codex=process.argv[2],faces=(process.argv[3]||'0,1,2,3,4,5').split(',').map(Number);
const MODEL='gpt-6-astra',EFFORT='xhigh',CONCURRENCY=3;
fs.mkdirSync(runs,{recursive:true});fs.mkdirSync(logs,{recursive:true});
for(const a of ingredientsA.keys()){const file=path.join(runs,`${a}-prompt.txt`);if(!fs.existsSync(file))fs.writeFileSync(file,filledPrompt(a));}
if(!codex){console.log('Prompts written.');process.exit(0);}
function run(a){
 const prompt=path.join(runs,`${a}-prompt.txt`),output=path.join(runs,`${a}-1.html`);
 if(fs.existsSync(output)){console.log(`${a}: already saved, skipped`);return Promise.resolve();}
 const message=`${WRAPPER}\n\nPrompt file: ${prompt}\nOutput file: ${output}`;
 const args=['exec','-m',MODEL,'-c',`model_reasoning_effort="${EFFORT}"`,'-c','approval_policy="never"','-s','workspace-write','-C',here,'--skip-git-repo-check','--json','-o',path.join(logs,`${a}-last.txt`),'-'];
 const started=new Date().toISOString();console.log(`${a}: started ${started}`);
 return new Promise(done=>{
  const child=spawn(codex,args,{stdio:['pipe',fs.openSync(path.join(logs,`${a}-events.jsonl`),'w'),fs.openSync(path.join(logs,`${a}-stderr.txt`),'w')]});
  child.stdin.end(message);
  child.on('close',code=>{fs.writeFileSync(path.join(logs,`${a}-run.json`),JSON.stringify({face:a,ingredient:ingredientsA[a],model:MODEL,effort:EFFORT,started,finished:new Date().toISOString(),exitCode:code,saved:fs.existsSync(output)},null,1));console.log(`${a}: exit ${code}, saved ${fs.existsSync(output)}`);done();});
 });
}
const queue=[...faces];await Promise.all(Array.from({length:CONCURRENCY},async()=>{while(queue.length)await run(queue.shift());}));
