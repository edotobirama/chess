import sys, json, cv2, numpy as np, pickle
sys.path.insert(0, '/home/claude/scripts')
import scan_diagrams as S
B = json.load(open('/home/claude/scans/boards.json'))
data = {}
for d, lst in B.items():
    recs = []
    for f, b in lst:
        img = cv2.imread(f if f.startswith('/') else '/home/claude/scans/' + f, 0)
        sc, nb = S.align(img, b)
        if sc < 0.8: continue
        _, vals = S.checker_score(img, nb)
        par = np.indices((8, 8)).sum(0) % 2
        dark_par = 1 if vals[par == 1].mean() < vals[par == 0].mean() else 0
        x, y, w, h = nb
        for r in range(8):
            for fl in range(8):
                s = w / 8
                a = int(x + s * fl + s * .06); bb = int(x + s * (fl + 1) - s * .06); c = int(y + h / 8 * r + s * .06); dd = int(y + h / 8 * (r + 1) - s * .06)
                cell = img[c:dd, a:bb].astype(np.float32)
                g = cv2.resize(cell, (24, 24), interpolation=cv2.INTER_AREA); g48 = cv2.resize(cell, (48, 48), interpolation=cv2.INTER_AREA)
                bg = np.median(np.concatenate([g[:3].ravel(), g[-3:].ravel(), g[:, :3].ravel(), g[:, -3:].ravel()]))
                core = g[4:20, 4:20]
                ink = float(np.clip(bg - core, 0, 255).mean()); white_ink = float(np.clip(core - bg, 0, 255).mean())
                recs.append({'f': f, 'box': nb, 'r': r, 'c': fl, 'dark': int(par[r, fl] == dark_par), 'g': g, 'g48': g48, 'bg': bg, 'ink': ink, 'wink': white_ink})
    data[d] = recs
    print(d, len(recs) // 64, 'boards')
pickle.dump(data, open('/home/claude/scans/cells.pkl', 'wb'))
