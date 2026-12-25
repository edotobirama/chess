"""One position, one answer: the reader's moves that differ between lessons of the same course.
usage: python3 consist.py [course ids]   (CHECKED=file for another data file)"""
import json, os, sys, chess, collections
H = os.path.dirname(os.path.abspath(__file__)); C = json.load(open(os.environ.get('CHECKED', H + '/../course-builder/courses.checked.json')))
def scan(c, upto=40):
    me = c['side'] == 'w'; pos = collections.defaultdict(lambda: collections.defaultdict(list))
    for l in c['lines']:
        b = chess.Board()
        for i, m in enumerate(l['moves'][:upto]):
            if b.turn == me: pos[b._transposition_key()][m].append((l['id'], i))
            b.push_san(m)
    return {k: v for k, v in pos.items() if len(v) > 1}
if __name__ == '__main__':
    for c in C:
        if len(sys.argv) > 1 and c['id'] not in sys.argv[1:]: continue
        d = scan(c); early = {k: v for k, v in d.items() if min(i for L in v.values() for _, i in L) < 16}
        print(c['id'], 'positions with two answers', len(d), 'early', len(early))
        if len(sys.argv) > 1 or len(early) > 3:
            for k, v in sorted(early.items(), key=lambda x: min(i for L in x[1].values() for _, i in L))[:8 if len(sys.argv) == 1 else 40]:
                i = min(i for L in v.values() for _, i in L); lid = next(iter(v.values()))[0]; mv = next(l['moves'] for l in c['lines'] if l['id'] == lid[0])[:lid[1]]
                print('   ', ' '.join(mv), '->', {m: len(L) for m, L in v.items()})
