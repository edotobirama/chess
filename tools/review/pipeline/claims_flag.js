const fs=require('fs'),vm=require('vm');const ROOT='/home/claude/chess';
global.window=global;global.T=s=>s;global.I18N={};
vm.runInThisContext(fs.readFileSync(ROOT+'/lib/chess.js','utf8')+'\nglobal.Chess=Chess;');
function load(f){vm.runInThisContext(fs.readFileSync(ROOT+'/'+f,'utf8').replace(/^const (\w+) =/m,'global.$1 =').replace(/^'use strict';/m,''));}
load('js/bookimport.js');load('js/ideas.js');global.sanWords=s=>s;
const L=fs.readFileSync(ROOT+'/js/lessons.js','utf8');vm.runInThisContext(L.slice(L.indexOf('const LessonMoves = {'),L.indexOf('/* ---------- the curriculum')).replace('const LessonMoves =','global.LessonMoves ='));
const all=JSON.parse(fs.readFileSync(process.env.INP||'/tmp/rv/inputs.json','utf8'));
const seen=new Set();
// claims "X attacks/eyes/hits/points at <square>": which pieces really attack that square in the position shown
const VERB=/\b(points?|pointing|aims?|aiming|aimed|eyes|eyeing|hits?|hitting|attacks?|attacking|targets?|pressures?|bites?|x-rays?|watch(?:es)?|covers?|guards?|protects?|controls?|stares?)\b[^.;:]{0,25}$/i;
for(const x of all){const i=x.inp; const t=i.text;
 const re=/\b([a-h][1-8])\b/g; let m;
 while((m=re.exec(t))){ const before=t.slice(Math.max(0,t.lastIndexOf('. ',m.index)+1), m.index); if(!VERB.test(before)) continue;
   const c=new Chess(i.bases[0]); const sq=m[1];
   const w=c.attackers(sq,'w'), b=c.attackers(sq,'b');
   const key=t.slice(0,80)+sq+i.bases[0]; if(seen.has(key)) continue; seen.add(key);
   {const mover=(x.turn==="w")?"b":"w"; const ma=(mover==="w")?w:b; const oa=(mover==="w")?b:w; if(!ma.length) console.log("FLAG", x.k, "|", t.slice(0,140), "|", sq, "| mover", mover, "W:", w.join(","), "B:", b.join(","));}
 }}
