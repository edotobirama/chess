import pickle, numpy as np, cv2, json, chess, warnings
warnings.filterwarnings('ignore')
from sklearn.svm import SVC
from skimage.feature import hog
from collections import defaultdict
from scan_labels import L
D = pickle.load(open('/home/claude/scans/cells.pkl', 'rb')); C = pickle.load(open('/home/claude/scans/clusters3.pkl', 'rb'))
def feat(r):
    g0 = r['g48'].astype(np.float32); sc = 150.0 / max(60.0, r.get('scale', 150.0))
    g = cv2.GaussianBlur(np.clip(r['bg'] - (r['bg'] - g0) * sc, 0, 255), (5, 5), 0)
    n = np.clip((r['bg'] - g) / 80, -1.5, 1.5)
    return np.concatenate([hog(g, orientations=9, pixels_per_cell=(8, 8), cells_per_block=(2, 2)) * 1.5, cv2.resize(n, (16, 16), interpolation=cv2.INTER_AREA).ravel() * 1.5])
TYPES = ['E', 'P', 'N', 'B', 'R', 'Q', 'K', 'J']
out = {}
for d, R in D.items():
    byb = defaultdict(list)
    for r in R: byb[(r['f'], tuple(r['box']))].append(r)
    for rs in byb.values():
        dv = np.concatenate([(r['bg'] - r['g48'].astype(np.float32)).ravel() for r in rs])
        scale = float(np.percentile(dv, 99.5))
        for r in rs: r['scale'] = scale
    F = np.array([feat(r) for r in R])
    ty = {}; co = {}
    for dk in (0, 1):
        idx, labels = C[(d, dk)]; lab = L[(d[:5], dk)]
        for i, l in zip(idx, labels):
            code = lab[l]
            if code in ('E', 'J'): ty[i] = code
            elif code != '?':
                if code[1] != '?': ty[i] = code[1]
                if code[0] in 'wb': co[i] = code[0]
    # one model per square colour for type, one for colour (pieces only)
    PT = np.zeros((len(R), len(TYPES))); PC = np.full(len(R), 0.5)
    for dk in (0, 1):
        ids = [i for i in range(len(R)) if R[i]['dark'] == dk]
        tr = [i for i in ids if i in ty]
        mt = SVC(C=4, probability=True, class_weight='balanced').fit(F[tr], [TYPES.index(ty[i]) for i in tr])
        p = mt.predict_proba(F[ids]); PT[np.ix_(ids, mt.classes_)] = p
        trc = [i for i in ids if i in co]
        mc = SVC(C=4, probability=True).fit(F[trc], [co[i] == 'b' for i in trc])
        PC[ids] = mc.predict_proba(F[ids])[:, list(mc.classes_).index(True)]
    boards = defaultdict(list)
    for j, r in enumerate(R): boards[(r['f'], tuple(r['box']))].append(j)
    res = []
    for (f, box), js in boards.items():
        js.sort(key=lambda j: (R[j]['r'], R[j]['c']))
        P = PT[js]; pc = PC[js]
        if (P.argmax(1) == 7).sum() > 2: continue
        typ = [TYPES[k] for k in P.argmax(1)]; colr = ['b' if v > .5 else 'w' for v in pc]
        for k in range(64):
            if typ[k] == 'P' and k // 8 in (0, 7):
                pp = P[k].copy(); pp[[1, 7]] = 0; typ[k] = TYPES[pp.argmax()]
        # kings: exactly one per side, chosen among crown-like squares by king probability
        for side in 'wb':
            crowns = [k for k in range(64) if colr[k] == side and typ[k] in ('K', 'Q')]
            if crowns:
                kk = max(crowns, key=lambda k: P[k][6] - P[k][5] * .3)
                for k in crowns: typ[k] = 'K' if k == kk else 'Q'
            else:
                other = 'b' if side == 'w' else 'w'
                cand = [k for k in range(64) if not (typ[k] == 'K' and colr[k] == other)]
                kk = max(cand, key=lambda k: P[k][6] + 0.5 * P[k][5])
                if P[kk][6] + 0.5 * P[kk][5] > .02: typ[kk] = 'K'; colr[kk] = side
        b = chess.Board(None)
        for k in range(64):
            if typ[k] in ('E', 'J'): continue
            b.set_piece_at(chess.square(k % 8, 7 - k // 8), chess.Piece.from_symbol(typ[k] if colr[k] == 'w' else typ[k].lower()))
        ok = len(b.pieces(chess.KING, True)) == 1 and len(b.pieces(chess.KING, False)) == 1 and len(b.pieces(chess.PAWN, True)) <= 8 and len(b.pieces(chess.PAWN, False)) <= 8
        alts = {}
        for k in range(64):
            sqn = chess.square_name(chess.square(k % 8, 7 - k // 8))
            cur = typ[k] if typ[k] in ('E', 'J') else (typ[k] if colr[k] == 'w' else typ[k].lower())
            opts = []
            order = np.argsort(P[k])[::-1]
            for o in order[:3]:
                t2 = TYPES[o]
                if P[k][o] < 0.08: continue
                for c2 in (colr[k], 'b' if colr[k] == 'w' else 'w'):
                    if t2 in ('E', 'J'): sym = '.'
                    else: sym = t2 if c2 == 'w' else t2.lower()
                    conf = P[k][o] * (pc[k] if c2 == 'b' else 1 - pc[k]) if t2 not in ('E', 'J') else P[k][o]
                    if conf >= 0.08 and sym != (cur if cur not in ('E', 'J') else '.') and sym not in opts: opts.append(sym)
            if opts: alts[sqn] = opts[:3]
        res.append({'f': f, 'box': list(box), 'fen': b.board_fen(), 'ok': ok, 'alts': alts})
    out[d] = res
    print(d, len(res), 'boards;', sum(x['ok'] for x in res), 'legal; avg uncertain squares', round(np.mean([len(x['alts']) for x in res]), 1))
json.dump(out, open('/home/claude/scans/recognised.json', 'w'))
