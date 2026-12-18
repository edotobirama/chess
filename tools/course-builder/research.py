"""Check course lines against the Lichess masters database: how often each move is played, and the
opponent's main alternatives that a line should answer. Usage: python research.py courses/x.txt"""
import sys, json, time, os, urllib.request, urllib.parse, pickle, chess
sys.path.insert(0, os.path.dirname(__file__))
from parse_courses import parse
CACHE = '/tmp/explorer.pkl'
cache = pickle.load(open(CACHE, 'rb')) if os.path.exists(CACHE) else {}
def explore(ucis):
    k = ','.join(ucis)
    if k in cache: return cache[k]
    url = 'https://explorer.lichess.ovh/masters?' + urllib.parse.urlencode({'play': k, 'moves': 8, 'topGames': 0})
    for _ in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'ChessLearner course research'}), timeout=20) as r: d = json.load(r); break
        except Exception as e: time.sleep(3); d = None
    time.sleep(0.25)
    cache[k] = d; pickle.dump(cache, open(CACHE, 'wb')); return d
if __name__ == '__main__':
  for f in sys.argv[1:]:
      for c in parse(open(f).read()):
          side = chess.WHITE if c['side'] == 'w' else chess.BLACK
          print('=' * 70, '\n', c['name'])
          for l in c['lines']:
              print('--', l['name'])
              b = chess.Board(); ucis = []
              for i, san in enumerate(l['moves']):
                  try: mv = b.parse_san(san)
                  except Exception: print('   ILLEGAL', san, b.fen()); break
                  d = explore(ucis)
                  if not d or not d.get('moves'): print(f'   {i:2} {san:7} (no master games here)'); b.push(mv); ucis.append(mv.uci()); continue
                  tot = sum(m['white'] + m['draws'] + m['black'] for m in d['moves'])
                  share = {m['san']: (m['white'] + m['draws'] + m['black']) / max(1, tot) for m in d['moves']}
                  mine = share.get(san, 0)
                  covered = {a[0] for a in l['alts'].get(str(i), [])}
                  note = ''
                  if b.turn != side:
                      miss = [f"{m['san']} {100 * (m['white'] + m['draws'] + m['black']) / tot:.0f}%" for m in d['moves'][:4] if m['san'] != san and m['san'] not in covered and (m['white'] + m['draws'] + m['black']) / tot >= 0.08]
                      if miss: note = '  alternatives not covered: ' + ', '.join(miss)
                  elif mine < 0.05: note = '  (rare in master games; top: ' + ', '.join(m['san'] for m in d['moves'][:3]) + ')'
                  print(f'   {i:2} {san:7} {100 * mine:5.1f}% of {tot:6}{note}')
                  b.push(mv); ucis.append(mv.uci())
