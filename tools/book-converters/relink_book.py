"""Relink one book: identify each section's game in the database, then run the strict linking pass."""
import sys, json, re
sys.path.insert(0, '/home/claude/scripts')
import relink, gamematch, game_attach as GA

HERO = {'morphy': 'Morphy', 'steinitz': 'Steinitz', 'cs': 'Lasker', 'mcc': 'Capablanca', 'cf': 'Capablanca', 'lasker': None, 'ms': 'Nimzowitsch'}
SRC = '/home/claude/data_round5_backup'
FRESH = set()
VALIDATE = {'lasker', 'cf', 'mcc', 'ms', 'bb', 'mason', 'cs', 'morphy', 'steinitz'}

def exact_diagrams_ls(d):
    """Chess Strategy: every diagram from the transcribers' typed diagrams (exact), replacing guessed boards and pictures."""
    import json as J
    D = J.load(open('/home/claude/books/ls_txt/diagrams.json'))
    n = 0
    for k, bl in enumerate(d):
        name = bl.get('fig') or (re.search(r'diag(\d+)', bl.get('src', '')) and 'diag' + re.search(r'diag(\d+)', bl['src']).group(1) if bl['t'] == 'img' else None)
        if not name: continue
        num = str(int(re.sub(r'\D', '', name)))
        if num in D:
            d[k] = {'t': 'fig', 'fen': D[num] + ' w - - 0 1', 'src': 'image', 'num': int(num)}; n += 1
    return n

def set_sides(out):
    """A diagram's side to move is whoever makes the first move the text plays from it."""
    import chess
    for i, bl in enumerate(out):
        if bl['t'] != 'fig': continue
        bf = chess.Board(bl['fen']).board_fen()
        for j in range(i + 1, min(len(out), i + 6)):
            if out[j]['t'] in ('fig', 'h'): break
            x = out[j].get('x') if isinstance(out[j].get('x'), str) else ''
            hit = None
            for m in relink.M_TAG.finditer(x):
                a = dict(relink.ATTR.findall(m.group(1)))
                if a.get('b') and a['b'].split(' ')[0] == bf: hit = a['b']; break
            if hit:
                f = bl['fen'].split(' '); f[1] = hit.split(' ')[1]; bl['fen'] = ' '.join(f); break

def run(b, year, out_path=None):
    var, d = relink.load(f'{SRC}/book_{b}.js')
    nx = exact_diagrams_ls(d) if b == 'lasker' else 0
    if b in FRESH:
        # the old links were made from wrong diagrams: decide every move again
        for bl in d:
            if isinstance(bl.get('x'), str) and bl['t'] != 'game': bl['x'] = relink.M_TAG.sub(lambda m: m.group(2), bl['x'])
    matches = {}; strong = {}
    have = set()
    for a, z in gamematch.sections(d):
        if any(bl['t'] == 'game' for bl in d[a:z]): have.add(a)
        gi, specs, info = gamematch.match_section(d[a:z], year, hero=HERO.get(b))
        if gi is not None:
            matches[a] = gi
            if info[1] >= 20 and info[0] >= 0.85: strong[a] = gi
    import copy
    d0 = d; d = copy.deepcopy(d)
    nf, nok = fix_diagrams(d, strong)
    nfix, nseen = db_correct(d, strong)
    out, st = relink.relink(d, year=year, matches=matches, validate_main=b in VALIDATE)
    st['diagrams_fixed'], st['diagrams_ok'] = nf, nok
    st['db_corrected'] = nfix
    st['exact_diagrams'] = nx
    set_sides(out)
    d = d0
    # a matched game becomes the section's full-game panel when the section has none yet
    final = []; secs = dict(gamematch.sections(out)); ends = {z: a for a, z in secs.items()}
    added = 0
    for i, bl in enumerate(out):
        if i in ends and ends[i] in matches and ends[i] not in have:
            g = gamematch.G[matches[ends[i]]]; final.append(game_block(g, matches[ends[i]])); added += 1
        final.append(bl)
    if len(out) in ends and ends[len(out)] in matches and ends[len(out)] not in have:
        g = gamematch.G[matches[ends[len(out)]]]; final.append(game_block(g, matches[ends[len(out)]])); added += 1
    return var, d, final, st, matches, added

def fix_diagrams(out, matches):
    """In a section whose game is known, every diagram must be a position of that game. A diagram that is not
    (misread scan, misplaced image) is replaced by the game position at the move the text continues from."""
    import chess, html as H
    fixed = 0; ok = 0
    for a, z in gamematch.sections(out):
        if a not in matches: continue
        line = relink.db_game_line(matches[a])
        keys = {x.board_fen(): x for x in line}
        for i in range(a, z):
            bl = out[i]
            if bl['t'] != 'fig' or bl.get('src') == 'image': continue
            b = chess.Board(bl['fen'])
            # the move number the text continues with after the diagram, else the last linked move before it
            ply = None
            for j in range(i + 1, min(z, i + 4)):
                if out[j]['t'] in ('fig', 'h', 'game'): break
                if out[j]['t'] != 'moves': continue
                t = gamematch.plain(out[j].get('x'))
                m = re.match(r"\s*(\d{1,3})\.\s*(\.\.\.|…)?", t)
                if m: ply = (int(m.group(1)) - 1) * 2 + (1 if m.group(2) else 0)
                break
            if ply is None:
                for j in range(i - 1, max(a, i - 4), -1):
                    x = out[j].get('x') if isinstance(out[j].get('x'), str) else ''
                    fs = re.findall(r'<m f="([^"]+)"(?![^>]*k=)', x)
                    if fs:
                        bb = chess.Board(fs[-1]); ply = (bb.fullmove_number - 1) * 2 + (0 if bb.turn else 1); break
            st = line[0]; p0 = (st.fullmove_number - 1) * 2 + (0 if st.turn else 1)
            if ply is not None and 0 <= ply - p0 < len(line):
                want = line[ply - p0]
                if b.board_fen() == want.board_fen(): bl['fen'] = want.fen(); ok += 1
                else: bl['fen'] = want.fen(); bl['src'] = 'game'; fixed += 1
            elif b.board_fen() in keys: ok += 1
    return fixed, ok

def game_block(g, gi):
    n = (len(g['u']) + 1) // 2
    return {'t': 'game', 'title': f"{g['w']} – {g['b']}, {g['ev']} {g['y']} ({g['res']}, {n} moves)".replace(' ?', ''), 'x': GA.game_html(g, gi)}

def db_correct(out, matches):
    """Old main-line links in an identified game's score that disagree with the game, where the printed move also
    fits the game's move at that point, are re-linked to the game (the text was ambiguous or the chain had drifted)."""
    import chess, html as H
    n = 0; seen = 0
    for a, z in gamematch.sections(out):
        if a not in matches: continue
        line = relink.db_game_line(matches[a])
        st = line[0]; p0 = (st.fullmove_number - 1) * 2 + (0 if st.turn else 1)
        def at(ply): return line[ply - p0] if 0 <= ply - p0 < len(line) else None
        for i in range(a, z):
            bl = out[i]
            if bl['t'] != 'moves' or not isinstance(bl.get('x'), str): continue
            def fix(m):
                nonlocal n, seen
                attrs = dict(relink.ATTR.findall(m.group(1)))
                if attrs.get('k'): return m.group(0)
                f = chess.Board(attrs['f']); ply = (f.fullmove_number - 1) * 2 + (0 if f.turn else 1) - 1
                before = at(ply); after = at(ply + 1)
                if before is None or after is None: return m.group(0)
                seen += 1
                if after.board_fen() == f.board_fen(): return m.group(0)
                runs = relink.find_runs(H.unescape(m.group(2)))
                if len(runs) != 1 or len(runs[0]['moves']) != 1: return m.group(0)
                mv = before.copy(); gm = None
                for x in mv.legal_moves:
                    c = mv.copy(); c.push(x)
                    if c.board_fen() == after.board_fen(): gm = x; break
                if gm is None or gm not in relink.cands(before, runs[0]['moves'][0]['spec']): return m.group(0)
                n += 1
                return f'<m f="{after.fen()}" u="{gm.uci()}" s="{before.san(gm)}" b="{before.fen()}" k="d">{m.group(2)}</m>'
            bl['x'] = relink.M_TAG.sub(fix, bl['x'])
    return n, seen

if __name__ == '__main__':
    for arg in sys.argv[1:]:
        b, year = arg.split(':')
        var, d, out, st, matches, added = run(b, int(year))
        cnt = lambda L, pat: sum(x.get('x', '').count(pat) for x in L if isinstance(x.get('x'), str) and x['t'] != 'game')
        print(b, 'links', cnt(d, '<m '), '->', cnt(out, '<m '), '| db games matched', len(matches), 'new panels', added, '| alts', cnt(out, ' a="'), '| diagrams fixed', st['diagrams_fixed'], 'confirmed', st['diagrams_ok'], '| main links corrected from game', st['db_corrected'], '| exact typed diagrams', st.get('exact_diagrams'), '| old links dropped (no valid start)', st.get('dropped_unfounded', 0))
        open(f'/tmp/relinked_{b}.js', 'w').write(f'window.{var}=' + json.dumps(out, separators=(',', ':'), ensure_ascii=False) + ';')
