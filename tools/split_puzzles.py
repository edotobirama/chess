"""Split data/puzzles.js (sorted by rating) into rating bands, data/pz/<from>.js, so the app loads only the band
around the player's rating first and the rest in the background. Run after changing data/puzzles.js."""
import json, os
D = os.path.join(os.path.dirname(__file__), '..', 'data')
s = open(os.path.join(D, 'puzzles.js')).read()
a = json.loads(s[s.index('['):s.rstrip().rstrip(';').rindex(']') + 1])
BANDS = [1300, 1600, 1800, 2000, 2200, 2400, 9999]
out = os.path.join(D, 'pz'); os.makedirs(out, exist_ok=True)
for lo, hi in zip(BANDS, BANDS[1:]):
    part = [p for p in a if lo <= p[3] < hi]
    open(os.path.join(out, f'{lo}.js'), 'w').write('(window.PZ_CHUNKS=window.PZ_CHUNKS||{})[%d]=' % lo + json.dumps(part, separators=(',', ':')) + ';')
    print(lo, hi, len(part))
