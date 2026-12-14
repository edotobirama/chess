"""'White: K, KKt1; Q, K1; R's, QR1, KB1 ... Black: K, KKt1; ...' (descriptive piece lists) -> board."""
import re, chess
PT = {'K': chess.KING, 'Q': chess.QUEEN, 'R': chess.ROOK, 'B': chess.BISHOP, 'Kt': chess.KNIGHT, 'P': chess.PAWN}
FILES = {'QR': 0, 'QKt': 1, 'QB': 2, 'Q': 3, 'K': 4, 'KB': 5, 'KKt': 6, 'KR': 7}
def square(s, white):
    m = re.fullmatch(r"(QR|QKt|QB|KR|KKt|KB|Q|K|R|Kt|B)(\d)", s.strip().replace(' ', ''))
    if not m: return None
    f = FILES.get(m.group(1)); r = int(m.group(2))
    if f is None: return None          # 'B1' without side: ambiguous file
    return chess.square(f, r - 1 if white else 8 - r)
def side(txt, white, b, amb):
    for grp in re.split(r";", txt):
        parts = [p.strip() for p in grp.split(',') if p.strip()]
        if not parts: continue
        m = re.match(r"(Kt|[KQRBP])(?:'?s)?\b", parts[0])
        if not m: continue
        pt = PT[m.group(1)]
        for sq in parts[1:]:
            q = square(sq, white)
            if q is None: amb.append((pt, white, sq.strip())); continue
            b.set_piece_at(q, chess.Piece(pt, white))
def parse(text):
    m = re.search(r"White\s*:\s*(.+?)[.;]?\s*Black\s*:\s*(.+?)(?:\)|\.(?:\s|$)|$)", text)
    if not m: return None
    b = chess.Board(None); amb = []
    side(m.group(1), True, b, amb); side(m.group(2), False, b, amb)
    # ambiguous squares like 'B1' (bishop's file): try both, keep what makes a legal-looking board
    for pt, white, sq in amb:
        mm = re.fullmatch(r"(R|Kt|B)(\d)", sq.replace(' ', ''))
        if not mm: continue
        for pre in ('K', 'Q'):
            q = square(pre + sq, white)
            if q is not None and b.piece_at(q) is None: b.set_piece_at(q, chess.Piece(pt, white)); break
    if len(b.pieces(chess.KING, True)) != 1 or len(b.pieces(chess.KING, False)) != 1: return None
    return b, m.start(), m.end()
if __name__ == '__main__':
    t = "White: K, KKt1; Q, K1; R's, QR1, KB1; B's, QB1, Q1; Kts, K3, KB3; P's, QR2, QKt2, QB2, Q3, KB4, KKt2, KR2. Black: K, KKt1; Q, Q2; R's, QR1, KB1; B's, QB1, K2; Kts, QB3, KB3; P's, QR2, QKt2, QB3, Q4, K3, KKt2, KR2."
    r = parse(t); print(r[0] if r else None)
