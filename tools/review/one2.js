const fs=require('fs'),vm=require('vm');const ROOT='/home/claude/chess';
global.window=global;global.T=s=>s;global.I18N={};
vm.runInThisContext(fs.readFileSync(ROOT+'/lib/chess.js','utf8')+'\nglobal.Chess=Chess;');
function load(f){vm.runInThisContext(fs.readFileSync(ROOT+'/'+f,'utf8').replace(/^const (\w+) =/m,'global.$1 =').replace(/^'use strict';/m,''));}
load('js/bookimport.js');load('js/ideas.js');global.sanWords=s=>s;
const L=fs.readFileSync(process.env.LJS||(ROOT+'/js/lessons.js'),'utf8');vm.runInThisContext(L.slice(L.indexOf('const LessonMoves = {'),L.indexOf('/* ---------- the curriculum')).replace('const LessonMoves =','global.LessonMoves ='));
const all=JSON.parse(fs.readFileSync(''+(process.env.INP||'/tmp/rv/inputs.json')+'','utf8'));
const key=process.argv[2]; const x=all.find(e=>e.k+'#'+e.j===key); const i=x.inp;
const text=process.argv[3]||i.text;
console.log('base', i.bases[0]); if(i.skip) console.log('skip', i.skip.san, 'me', i.me);
const N=LessonMoves.parse(text,i.bases.slice(),{plans:true,skip:i.skip,history:i.hist,me:i.me});
for(const m of N.marks) console.log(JSON.stringify({at:m.at,plan:m.plan,branch:m.branch,threat:m.threat,label:m.label,from:m.from,to:m.to,fen:m.fen&&m.fen.split(' ')[0]}));
