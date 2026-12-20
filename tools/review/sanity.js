const fs=require('fs'),vm=require('vm');const ROOT='/home/claude/chess';
global.window=global;global.T=s=>s;global.I18N={};
vm.runInThisContext(fs.readFileSync(ROOT+'/lib/chess.js','utf8')+'\nglobal.Chess=Chess;');
function load(f){vm.runInThisContext(fs.readFileSync(ROOT+'/'+f,'utf8').replace(/^const (\w+) =/m,'global.$1 =').replace(/^'use strict';/m,''));}
load('js/bookimport.js');load('js/ideas.js');global.sanWords=s=>s;
const L=fs.readFileSync(ROOT+'/js/lessons.js','utf8');vm.runInThisContext(L.slice(L.indexOf('const LessonMoves = {'),L.indexOf('/* ---------- the curriculum')).replace('const LessonMoves =','global.LessonMoves ='));
const all=JSON.parse(fs.readFileSync('/tmp/rv/inputs.json','utf8'));
const out=[];
for(const x of all){ const i=x.inp; if(i.intro && !/\b1\.\s*[a-hKQRBNO]/.test(i.text)) continue;
  const N=LessonMoves.parse(i.text,i.bases.slice(),{plans:true,skip:i.skip,history:i.hist,me:i.me});
  const mk=N.marks.filter(m=>!m.square&&!m.threat); const probs=[];
  mk.forEach((m,k)=>{ const c=new Chess(m.fen), p=c.get(m.from), t=c.get(m.to);
    if(!p){probs.push('nopiece '+m.from);return;}
    const dy=Math.abs(+m.to[1]-+m.from[1]), dx=Math.abs(m.to.charCodeAt(0)-m.from.charCodeAt(0));
    if(p.type==='p'&&dy>2) probs.push('pawn3 '+m.from+m.to);
    if(p.type==='p'&&dx===1&&!t&&!BoardIdeas.epVictim(c,m.from,m.to,p.color)) probs.push('pawndiag '+m.from+m.to);
    if(p.type==='p'&&dx>1) probs.push('pawnjump '+m.from+m.to);
    if(m.label&&m.label.startsWith('…')&&p.color!=='b') probs.push('colour '+m.label);
    if(m.label&&/^[KQRBNa-hO]/.test(m.label)&&p.color!=='w'&&!m.prose) probs.push('colourW '+m.label);
    if(t&&t.color===p.color) probs.push('owncap '+m.from+m.to);
    if(k>0&&mk[k-1].plan&&m.plan&&!m.branch&&mk[k-1].to===m.from&&mk[k-1].from===m.to) probs.push('backforth '+m.from+m.to);
  });
  // a piece that walks 3+ plan steps in a row (king/knight journeys told by the words)
  let run=1; for(let k=1;k<mk.length;k++){ if(mk[k].plan&&mk[k-1].plan&&mk[k-1].to===mk[k].from&&!mk[k].branch){ run++; if(run===3) probs.push('walk3 '+mk[k-2].from+'-'+mk[k].to);} else run=1; }
  if(probs.length) out.push(x.k+'#'+x.j+' '+probs.join(', ')+'\n    '+x.t.slice(0,200));
}
console.log(out.join('\n')); console.log(out.length,'flagged');
