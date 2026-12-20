const fs=require('fs'),vm=require('vm');global.window=global;global.T=s=>s;global.I18N={};
vm.runInThisContext(fs.readFileSync('lib/chess.js','utf8')+'\nglobal.Chess=Chess;');
function load(f){vm.runInThisContext(fs.readFileSync(f,'utf8').replace(/^const (\w+) =/m,'global.$1 =').replace(/^'use strict';/m,''));}
load('js/bookimport.js');load('js/ideas.js');global.sanWords=s=>s;
const L=fs.readFileSync('js/lessons.js','utf8');vm.runInThisContext(L.slice(L.indexOf('const LessonMoves = {'),L.indexOf('/* ---------- the curriculum')).replace('const LessonMoves =','global.LessonMoves ='));
let n=0,err=0,t0=Date.now(),maxT=0;const fens=['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1','r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4','8/5pk1/6p1/1P5p/8/6P1/5PKP/8 w - - 0 40'];
for(const f of ['data/courses.js','data/structures.js','data/eglessons.js','data/egcourse.js','data/endgames.js']){
  const src=fs.readFileSync(f,'utf8'); const strs=src.match(/"(?:[^"\\]|\\.){25,}"/g)||[];
  for(const q of strs){let s;try{s=JSON.parse(q)}catch(e){continue} if(!/[KQRBN][a-h]?x?[a-h][1-8]|\.\.\.|\b(the|your) (knight|king|bishop|rook|queen)\b/.test(s))continue;
    for(const fen of fens){const a=Date.now();try{LessonMoves.parse(s,[fen],{me:'w',history:fens});n++}catch(e){err++;if(err<5)console.log('ERR',e.message,s.slice(0,80))} maxT=Math.max(maxT,Date.now()-a);}}
}
console.log('parsed',n,'errors',err,'ms total',Date.now()-t0,'max one',maxT);
