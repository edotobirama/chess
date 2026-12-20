# stream a Lichess monthly PGN dump (zstd) from stdin; write elo/speed/first plies of non-bullet rated games
import sys, io, re, gzip, zstandard
MAXP = 40
out = gzip.open(sys.argv[1], 'wt', compresslevel=4)
d = zstandard.ZstdDecompressor().stream_reader(sys.stdin.buffer, read_size=1 << 20)
txt = io.TextIOWrapper(d, encoding='utf-8', errors='ignore')
com = re.compile(r'\{[^}]*\}'); num = re.compile(r'\d+\.(\.\.)?')
ev = we = be = None; n = k = 0
try:
    for line in txt:
        if line.startswith('['):
            if line.startswith('[Event '): ev = line[8:-3]
            elif line.startswith('[WhiteElo '): we = line[11:-3]
            elif line.startswith('[BlackElo '): be = line[11:-3]
            continue
        if line.startswith('1.') and ev:
            n += 1
            sp = 'b' if 'Blitz' in ev else 'r' if 'Rapid' in ev else 'c' if 'Classical' in ev else None
            if sp and we and be and we.isdigit() and be.isdigit():
                mv = num.sub(' ', com.sub(' ', line)).split()
                mv = [m for m in mv if m not in ('1-0', '0-1', '1/2-1/2', '*')][:MAXP]
                mv = [m.rstrip('?!') for m in mv]
                if len(mv) >= 4: out.write(f'{we}\t{be}\t{sp}\t{" ".join(mv)}\n'); k += 1
            ev = we = be = None
            if n % 500000 == 0: print(n, k, flush=True)
except Exception as e:
    print('stopped:', type(e).__name__, str(e)[:100], flush=True)
out.close(); print('done', n, k, flush=True)
