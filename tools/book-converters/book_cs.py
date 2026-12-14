import re, sys
sys.path.insert(0, '/home/claude/scripts')
import ocr_book
SRC = '/home/claude/books/ia/commonsenseinche00laskrich.txt'
L = open(SRC, encoding='utf-8', errors='ignore').read().split('\n')
start = next(i for i, l in enumerate(L) if l.startswith('PREFACE'))
end = next(i for i, l in enumerate(L) if l.startswith('Thk  End') or l.startswith('The  End'))
n = [0]
def heads(ln, i, LL):
    if ln.startswith('PREFACE'): return 'Preface'
    if re.match(r'^No\.\s+\d', ln.strip()): return None
    if ln.startswith('Gentlemen,'):
        n[0] += 1; return ('Lecture ' + str(n[0]), True)
    return None
out, st = ocr_book.build(SRC, start, end + 3, heads, 'BOOK_CS', '/home/claude/app/data/book_cs.js', header_re=r"(COMMON SENSE IN CHESS\.?|\d+\s+COMMON SENSE IN CHESS\.?)")
print(st, len(out))
