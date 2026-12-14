"""Find chess diagrams on scanned book pages and cut them into 64 square images."""
import cv2, numpy as np, sys, os, json

def find_boards(path, debug=False):
    img = cv2.imread(path, cv2.IMREAD_GRAYSCALE)
    if img is None: return []
    H, W = img.shape
    th = cv2.adaptiveThreshold(img, 255, cv2.ADAPTIVE_THRESH_MEAN_C, cv2.THRESH_BINARY_INV, 35, 15)
    cnts, hier = cv2.findContours(th, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE)
    cands = []
    for c in cnts:
        x, y, w, h = cv2.boundingRect(c)
        if w < 0.28 * W or h < 0.28 * W or w > 0.98 * W: continue
        if not 0.88 < w / h < 1.12: continue
        area = cv2.contourArea(c)
        if area < 0.75 * w * h: continue
        cands.append((x, y, w, h))
    # keep innermost rectangle of each nested group (the playing area, not the outer frame)
    cands.sort(key=lambda r: r[2] * r[3])
    boards = []
    for r in cands:
        x, y, w, h = r
        if any(bx >= x - 4 and by >= y - 4 and bx + bw <= x + w + 4 and by + bh <= y + h + 4 for bx, by, bw, bh in boards): continue
        boards.append(r)
    out = []
    for (x, y, w, h) in boards:
        out.append(refine(img, th, x, y, w, h))
    return [b for b in out if b is not None]

def refine(img, th, x, y, w, h):
    """Tighten the box to the 8x8 squares: strip the frame lines at the edges."""
    sub = th[y:y + h, x:x + w]
    def trim(profile, n):
        lo, hi = 0, n - 1
        lim = int(n * 0.06)
        while lo < lim and profile[lo] > 0.5: lo += 1
        while hi > n - lim and profile[hi] > 0.5: hi -= 1
        return lo, hi
    cols = sub.mean(axis=0) / 255; rows = sub.mean(axis=1) / 255
    l, r = trim(cols, w); t, b = trim(rows, h)
    x2, y2, w2, h2 = x + l, y + t, r - l + 1, b - t + 1
    if not 0.9 < w2 / h2 < 1.1: return None
    return (int(x2), int(y2), int(w2), int(h2))

def cells(img, box, size=32, inset=0.1):
    x, y, w, h = box
    out = []
    for r in range(8):
        for f in range(8):
            cx0 = x + w * f / 8; cy0 = y + h * r / 8
            a = int(cx0 + w / 8 * inset); b = int(cx0 + w / 8 * (1 - inset))
            c = int(cy0 + h / 8 * inset); d = int(cy0 + h / 8 * (1 - inset))
            out.append(cv2.resize(img[c:d, a:b], (size, size), interpolation=cv2.INTER_AREA))
    return out

if __name__ == '__main__':
    for p in sys.argv[1:]:
        bs = find_boards(p); print(p, bs)
        img = cv2.imread(p)
        for b in bs: cv2.rectangle(img, (b[0], b[1]), (b[0] + b[2], b[1] + b[3]), (0, 0, 255), 4)
        cv2.imwrite('/tmp/dbg_' + os.path.basename(p), cv2.resize(img, None, fx=.4, fy=.4))

def checker_score(img, box):
    """How well the 8x8 grid in `box` matches alternating light/dark squares (corners of each cell)."""
    x, y, w, h = box
    vals = np.zeros((8, 8))
    for r in range(8):
        for f in range(8):
            a = int(x + w * f / 8); c = int(y + h * r / 8); s = int(w / 8)
            k = max(2, s // 5)
            patch = np.concatenate([img[c + 2:c + k, a + 2:a + k].ravel(), img[c + s - k:c + s - 2, a + s - k:a + s - 2].ravel(),
                                    img[c + 2:c + k, a + s - k:a + s - 2].ravel(), img[c + s - k:c + s - 2, a + 2:a + k].ravel()])
            vals[r, f] = patch.mean() if patch.size else 255
    pat = (np.indices((8, 8)).sum(0) % 2) * 2 - 1
    v = vals - vals.mean()
    return float(abs((v * pat).sum()) / (np.abs(v).sum() + 1e-6)), vals

def align(img, box):
    x, y, w, h = box
    best = (checker_score(img, box)[0], box)
    for s in np.linspace(0, 0.10, 11):
        for dx in (-0.01, 0, 0.01):
            for dy in (-0.01, 0, 0.01):
                b = (int(x + w * (s / 2 + dx)), int(y + h * (s / 2 + dy)), int(w * (1 - s)), int(h * (1 - s)))
                sc = checker_score(img, b)[0]
                if sc > best[0] + 1e-3: best = (sc, b)
    return best
