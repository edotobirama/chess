const fs=require('fs'),vm=require('vm');const ROOT='/home/claude/chess';
global.window=global;global.T=s=>s;global.I18N={};
vm.runInThisContext(fs.readFileSync(ROOT+'/lib/chess.js','utf8')+'\nglobal.Chess=Chess;');
function load(f){vm.runInThisContext(fs.readFileSync(ROOT+'/'+f,'utf8').replace(/^const (\w+) =/m,'global.$1 =').replace(/^'use strict';/m,''));}
load('js/bookimport.js');load('js/ideas.js');global.sanWords=s=>s;
const L=fs.readFileSync(ROOT+'/js/lessons.js','utf8');vm.runInThisContext(L.slice(L.indexOf('const LessonMoves = {'),L.indexOf('/* ---------- the curriculum')).replace('const LessonMoves =','global.LessonMoves ='));
const all=JSON.parse(fs.readFileSync(process.env.INP||'/tmp/rv/inputs.json','utf8'));
const out=[]; let n=0, arrows=0;
for(const x of all){const i=x.inp; if(i.intro && !/\b1\.\s*[a-hKQRBNO]/.test(i.text)) continue;
 const N=LessonMoves.parse(i.text,i.bases.slice(),{plans:true,skip:i.skip,history:i.hist,me:i.me});
 const sq=N.marks.filter(m=>m.square); if(!sq.length) continue; n++;
 const c=new Chess(i.bases[0]);
 out.push(x.k+'#'+x.j+' '+i.text.replace(/\s+/g,' ')+'\n    O '+sq.map(m=>{const p=c.get(m.square); if(m.from) arrows++; return m.square+(p?'('+(p.color==='w'?p.type.toUpperCase():p.type)+')':'')+(m.from?'<-'+m.from:'');}).join(' '));}
fs.writeFileSync(process.argv[2]||'/tmp/rv/sq.txt', out.join('\n')); console.log(n,'texts with rings,',arrows,'arrows');
