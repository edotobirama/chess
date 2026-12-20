const fs=require('fs'),vm=require('vm');const ROOT='/home/claude/chess';
global.window=global;global.T=s=>s;global.I18N={};
vm.runInThisContext(fs.readFileSync(ROOT+'/lib/chess.js','utf8')+'\nglobal.Chess=Chess;');
function load(f){vm.runInThisContext(fs.readFileSync(ROOT+'/'+f,'utf8').replace(/^const (\w+) =/m,'global.$1 =').replace(/^'use strict';/m,''));}
load('js/bookimport.js');load('js/ideas.js');global.sanWords=s=>s;
const L=fs.readFileSync(ROOT+'/js/lessons.js','utf8');vm.runInThisContext(L.slice(L.indexOf('const LessonMoves = {'),L.indexOf('/* ---------- the curriculum')).replace('const LessonMoves =','global.LessonMoves ='));
const PN={k:'K',q:'Q',r:'R',b:'B',n:'N',p:''};
const all=JSON.parse(fs.readFileSync('/tmp/rv/inputs.json','utf8'));
const only=process.argv[2]?new RegExp(process.argv[2]):null;
const lines=[];
for(const x of all){ if(only&&!only.test(x.k+'#'+x.j)) continue; const i=x.inp; let N={marks:[]};
  if(!(i.intro && !/\b1\.\s*[a-hKQRBNO]/.test(i.text))) { try{ N=LessonMoves.parse(i.text,i.bases.slice(),{plans:true,skip:i.skip,history:i.hist,me:i.me}); }catch(e){ lines.push('ERROR '+x.k+'#'+x.j+' '+e.stack.split('\n').slice(0,3).join(' ')); continue; } }
  const shown=N.marks.filter(m=>!m.square).map(m=>{ if(m.threat) return 'X'+m.from+m.to; const b=new Chess(m.fen); const p=b.get(m.from); const pc=p?(p.color==='b'?'…':'')+(PN[p.type]||''):'?'; return (m.branch?'| ':'')+(m.plan?'~':'')+pc+m.from+'-'+m.to; }).join(' ');
  lines.push(`${x.k}#${x.j} [${x.turn}${x.mv?' after '+x.mv:''}] ${x.t}\n    => ${shown||'(nothing shown)'}`);
}
fs.writeFileSync(process.argv[3]||'/tmp/rv/new.txt',lines.join('\n')); console.log(lines.length,'entries');
