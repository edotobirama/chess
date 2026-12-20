// Runs the app's own LessonMoves parser over every lesson text and reports moves the text names that are not shown.
const fs = require('fs'), vm = require('vm');
const ROOT = process.argv[2] || '/home/claude/chess';
global.window = global; global.T = s => s; global.document = undefined; global.I18N = {};
const ctx = vm.createContext(global);
function load(f) { vm.runInThisContext(fs.readFileSync(ROOT + '/' + f, 'utf8').replace(/^const (\w+) =/m, 'global.$1 =').replace(/^'use strict';/m, ''), { filename: f }); }
vm.runInThisContext(fs.readFileSync(ROOT + '/lib/chess.js', 'utf8') + '\nglobal.Chess = Chess;');
load('js/bookimport.js'); load('js/ideas.js');
const L = fs.readFileSync(ROOT + '/js/lessons.js', 'utf8');
const sw = L.slice(L.indexOf('function sanWords('), L.indexOf('const LessonMoves'));
global.sanWords = s => s;
const lmSrc = L.slice(L.indexOf('const LessonMoves = {'), L.indexOf('/* ---------- the curriculum'));
vm.runInThisContext(lmSrc.replace('const LessonMoves =', 'global.LessonMoves ='));
for (const f of ['data/curriculum.js', 'data/traps.js', 'data/beginner.js']) vm.runInThisContext(fs.readFileSync(ROOT + '/' + f, 'utf8'));
const lessons = [...CURRICULUM.concept, ...TRAP_LESSONS, ...BEGINNER_LESSONS];
const TOK = /(?:(\d{1,3})\.(?:\s*\.\.)?\s*|\.\.\.|…)?(?<![\w\-/])(O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|[a-h]x[a-h][1-8](?:=[QRBN])?[+#]?|[a-h][1-8](?:=[QRBN])?[+#]?)(?![\w-])/g;
let total = 0, shown = 0; const missed = [];
const SHOW = (process.argv[3] || '').split(',');
let HIST = [];
function check(id, text, bases, plans, skip) {
  if (!text) return;
  const N = LessonMoves.parse(text, bases, { plans, skip, history: HIST, me: CUR.orientation });
  if (process.env.PROSELOG) { const pt = LessonMoves.proseTokens(text, CUR.orientation); if (pt !== text) { const toks = [...pt.matchAll(/[\u2061\u2062\u2063]([^\u2063]+)\u2063/g)].map(x => x[1]); const shownP = N.marks.filter(m => m.plan || m.san).length; console.log(id.padEnd(22), toks.join(' ').padEnd(16), '| marks:', N.marks.map(m => m.square ? '['+m.square+']' : (m.plan ? '~' : '') + (m.label || m.from + '-' + m.to)).join(' '), '|', (pt.match(/[^.]*[\u2061\u2062\u2063][^.]*/) || [''])[0].replace(/[\u2061\u2062\u2063][^\u2063]+\u2063/g, '«»').slice(-90)); } }
  if (SHOW.includes(id.split('#')[0])) console.log('\n' + id + ': ' + text + '\n   => ' + N.marks.map(m => m.square ? '[' + m.square + ']' : (m.branch ? '| ' : '') + (m.plan ? '~' : '') + (m.label || (m.from + '-' + m.to))).join(' '));
  const marked = N.marks.filter(m => !m.square).length + (N.skipped || 0);
  const toks = [...text.matchAll(TOK)].filter(m => !/^[a-h][1-8]$/.test(m[2]) || m[0].startsWith('.') || m[0].startsWith('…') || /\d/.test(m[1] || ''));
  const notSquare = toks.filter(m => !/^[a-h][1-8]/.test(text.slice(m.index + m[0].length, m.index + m[0].length + 8).replace(/^-/, '')) );
  total += toks.length; shown += Math.min(marked, toks.length);
  if (marked < toks.length) missed.push(`${id} | ${toks.length - marked} of ${toks.length} | ${text.slice(0, 150)}`);
}
let CUR = null;
for (const l of lessons) { CUR = l;
  let c = new Chess(); let fen0 = null; HIST = [c.fen()];
  for (const [i, s] of l.steps.entries()) {
    if (s.fen) { c = new Chess(s.fen); HIST.push(c.fen()); }
    const before = c.fen();
    if (s.san) { try { c.move(s.san); HIST.push(c.fen()); } catch (e) { missed.push(l.id + ' ILLEGAL ' + s.san); break; } }
    const after = c.fen();
    if (s.ask) { check(l.id + '#then', s.then, [after, before], true, { fen: before, san: s.san }); continue; }
    const nextAsk = l.steps[i + 1] && l.steps[i + 1].ask ? l.steps[i + 1] : null;
    if (nextAsk && s.say) { const N = LessonMoves.parse(s.say, [after, before], { plans: true, skip: s.san ? { fen: before, san: s.san } : null, history: HIST, me: l.orientation }); const av = new Set(); for (const sn of [nextAsk.san, ...(nextAsk.accept || [])]) { try { const mv = new Chess(after).move(sn); av.add(mv.from + mv.to); } catch (e) { } } let cut = false, kept = 0, lost = 0; for (const mk of N.marks) { if (mk.square || mk.branch) cut = false; if (cut) { lost++; continue; } if (!mk.square && mk.prose && av.has(mk.from + mk.to)) { cut = true; lost++; continue; } if (!mk.square) kept++; } if (lost) console.log('CUT', l.id, 'kept', kept, 'lost', lost, '|', s.say.slice(0, 110)); }
    check(l.id, s.say, [after, before], !s.ask, s.san ? { fen: before, san: s.san } : null);
  }
}
console.log('lessons', lessons.length, 'move tokens', total, 'shown', shown, 'missed texts', missed.length);
fs.writeFileSync('/tmp/lm/missed.txt', missed.join('\n'));
