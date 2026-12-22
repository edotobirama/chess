"""Extend a course's main line to a target length: the masters' most played move when it is within a margin of the
engine's best (our side 35cp, the opponent 60cp), else the engine's move. Prints a skel block for autonote.py.
usage: python3 extend.py <course id> [target plies, default 28]"""
import os, sys, json, chess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import res
cid = sys.argv[1]; T = int(sys.argv[2]) if len(sys.argv) > 2 else 28
c = next(x for x in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'course-builder', 'courses.json'))) if x['id'] == cid)
me = chess.WHITE if c['side'] == 'w' else chess.BLACK
PREF = set(c.get('prefer', []))
mv = list(c['lines'][0]['moves']); b = chess.Board(); u = []
for m in mv: x = b.parse_san(m); u.append(x.uci()); b.push(x)
new = []
while len(mv) + len(new) < T:
    sf = res.ev(b, 18, 4)
    def sc(r): s = r[0]; return s if b.turn == chess.WHITE else -s
    best = sf[0]; d = res.masters(u); pick = None
    if d and d.get('moves'):
        top = d['moves'][0]; n = top['white'] + top['draws'] + top['black']
        if n >= 5:
            for r in sf:
                if r[1] and r[1][0] == top['uci'] and sc(best) - sc(r) <= (35 if b.turn == me else 60): pick = top['uci']
            if not pick and top['uci'] not in [r[1][0] for r in sf if r[1]]:
                bb = b.copy(); bb.push_uci(top['uci']); s2 = res.ev(bb, 16, 1)[0][0]; s2 = s2 if b.turn == chess.WHITE else -s2
                if sc(best) - s2 <= (35 if b.turn == me else 60): pick = top['uci']
    if not pick: pick = best[1][0]
    if b.turn == me and PREF and b.san(chess.Move.from_uci(pick)).rstrip('+#') not in PREF:
        for r in sf:
            if r[1] and b.san(chess.Move.from_uci(r[1][0])).rstrip('+#') in PREF and sc(best) - sc(r) <= 35: pick = r[1][0]; break
    m = chess.Move.from_uci(pick); new.append(b.san(m)); u.append(pick); b.push(m)
print('# extension of', cid)
print('@line [%s-?] ?: main' % cid); print('@level 1'); print(' '.join(mv))
for s in new: print(s + ' {?}')
print('\n# lines: 1')
if res.eng: res.eng.quit()
