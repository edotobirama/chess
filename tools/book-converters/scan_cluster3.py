import pickle, numpy as np, cv2, sys
from sklearn.cluster import KMeans
from skimage.feature import hog
D = pickle.load(open('/home/claude/scans/cells.pkl', 'rb'))
def feat(r):
    g = cv2.GaussianBlur(r['g48'].astype(np.float32), (5, 5), 0)
    n = np.clip((r['bg'] - g) / 80, -1.5, 1.5)
    return np.concatenate([hog(g, orientations=9, pixels_per_cell=(8, 8), cells_per_block=(2, 2)) * 1.5, cv2.resize(n, (16, 16), interpolation=cv2.INTER_AREA).ravel() * 1.5])
res = {}
for d, R in D.items():
    for dk in (0, 1):
        idx = [i for i, r in enumerate(R) if r['dark'] == dk]
        # drop obviously empty squares first (low ink both ways) to spend clusters on pieces
        X = np.array([feat(R[i]) for i in idx])
        K = 30
        km = KMeans(n_clusters=K, n_init=4, random_state=0).fit(X)
        res[(d, dk)] = (idx, km.labels_)
        rng = np.random.default_rng(3); rows = []
        for k in range(K):
            mem = [idx[j] for j in np.where(km.labels_ == k)[0]]
            back = sum(R[i]['r'] in (0, 7) for i in mem)
            pick = rng.choice(mem, min(9, len(mem)), replace=False)
            tiles = [cv2.resize(R[i]['g48'], (56, 56)).astype(np.uint8) for i in pick]
            while len(tiles) < 9: tiles.append(np.full((56, 56), 255, np.uint8))
            lab = np.full((56, 84), 255, np.uint8); cv2.putText(lab, str(k), (3, 26), 0, .8, 0, 2); cv2.putText(lab, f'{len(mem)}/{back}', (3, 48), 0, .45, 0, 1)
            rows.append(np.hstack([lab] + tiles))
        L = np.vstack(rows[:15]); Rr = np.vstack(rows[15:])
        cv2.imwrite(f'/tmp/b_{d[:5]}_{dk}.png', np.hstack([L, np.full((L.shape[0], 20), 255, np.uint8), Rr]))
pickle.dump(res, open('/home/claude/scans/clusters3.pkl', 'wb'))
print('ok')
