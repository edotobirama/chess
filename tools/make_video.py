"""Turn a Chess Ascent lesson into an MP4 video with narration.

Usage:
  1. In the app, open any lesson and click "Video script". This saves a .json file.
  2. pip install pillow imageio-ffmpeg edge-tts      (edge-tts = natural Microsoft voices, needs internet)
     (or: pip install pyttsx3  for offline Windows voices)
  3. python make_video.py lesson.json  [--voice en-IN-PrabhatNeural] [--size 1920x1080] [--vertical]

Voices: en-IN-NeerjaNeural, en-IN-PrabhatNeural, en-US-GuyNeural, hi-IN-SwaraNeural, hi-IN-MadhurNeural...
--vertical makes a 1080x1920 video for Shorts, Reels and TikTok.
"""
import json, os, sys, subprocess, tempfile, argparse, asyncio, shutil, wave, struct
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
LIGHT, DARK = (238, 238, 210), (118, 150, 86)
LAST_L, LAST_D = (246, 246, 130), (187, 203, 68)
BG = (22, 26, 24)

def ffmpeg():
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except ImportError:
        if shutil.which('ffmpeg'): return 'ffmpeg'
        sys.exit('Please run: pip install imageio-ffmpeg')

def font(size, bold=False):
    for name in (['segoeuib.ttf', 'arialbd.ttf', 'DejaVuSans-Bold.ttf'] if bold else ['segoeui.ttf', 'arial.ttf', 'DejaVuSans.ttf']) + ['Nirmala.ttf', 'NotoSansDevanagari-Regular.ttf']:
        try: return ImageFont.truetype(name, size)
        except OSError: pass
    return ImageFont.load_default()

PIECES = {}
def piece(code, size):
    k = (code, size)
    if k not in PIECES: PIECES[k] = Image.open(os.path.join(HERE, 'pieces', code + '.png')).convert('RGBA').resize((size, size), Image.LANCZOS)
    return PIECES[k]

def sq_xy(sq, flip, cell):
    f, r = ord(sq[0]) - 97, int(sq[1]) - 1
    x, y = (7 - f, r) if flip else (f, 7 - r)
    return x * cell, y * cell

def draw_board(fen, last=None, arrows=(), flip=False, size=720):
    cell = size // 8; img = Image.new('RGB', (cell * 8, cell * 8)); d = ImageDraw.Draw(img, 'RGBA')
    hl = {last['from'], last['to']} if last else set()
    for r in range(8):
        for f in range(8):
            sq = 'abcdefgh'[f] + str(r + 1); x, y = sq_xy(sq, flip, cell); light = (f + r) % 2 == 1
            col = (LAST_L if light else LAST_D) if sq in hl else (LIGHT if light else DARK)
            d.rectangle([x, y, x + cell, y + cell], fill=col)
    rows = fen.split()[0].split('/')
    for ri, row in enumerate(rows):
        f = 0
        for ch in row:
            if ch.isdigit(): f += int(ch); continue
            sq = 'abcdefgh'[f] + str(8 - ri); x, y = sq_xy(sq, flip, cell)
            code = ('w' if ch.isupper() else 'b') + ch.upper()
            img.paste(piece(code, int(cell * .92)), (x + int(cell * .04), y + int(cell * .04)), piece(code, int(cell * .92)))
            f += 1
    for a in arrows:
        x1, y1 = sq_xy(a['from'], flip, cell); x2, y2 = sq_xy(a['to'], flip, cell)
        x1 += cell // 2; y1 += cell // 2; x2 += cell // 2; y2 += cell // 2
        col = (21, 120, 27, 200)
        if 'color' in a and 'rgba' in a['color']:
            v = a['color'][5:-1].split(','); col = (int(v[0]), int(v[1]), int(v[2]), int(float(v[3]) * 255))
        d.line([x1, y1, x2, y2], fill=col, width=cell // 6)
        import math
        ang = math.atan2(y2 - y1, x2 - x1); hw = cell * .3
        tip = (x2, y2); b1 = (x2 - math.cos(ang) * hw * 1.4 + math.cos(ang + 1.57) * hw, y2 - math.sin(ang) * hw * 1.4 + math.sin(ang + 1.57) * hw)
        b2 = (x2 - math.cos(ang) * hw * 1.4 - math.cos(ang + 1.57) * hw, y2 - math.sin(ang) * hw * 1.4 - math.sin(ang + 1.57) * hw)
        d.polygon([tip, b1, b2], fill=col)
    return img

def wrap(d, text, fnt, width):
    words, lines, cur = text.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if d.textlength(t, font=fnt) <= width: cur = t
        else: lines.append(cur); cur = w
    if cur: lines.append(cur)
    return lines

def frame(step, title, course, W, H, vertical, flip):
    img = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(img)
    if vertical:
        bs = W - 60; board = draw_board(step['fen'], step.get('last'), step.get('arrows', []), flip, bs); img.paste(board, (30, int(H * .22)))
        d.text((40, 60), course, font=font(34), fill=(150, 170, 160)); y = 110
        for line in wrap(d, title, font(54, True), W - 80)[:3]: d.text((40, y), line, font=font(54, True), fill=(255, 255, 255)); y += 64
        y = int(H * .22) + bs + 40
        for line in wrap(d, step.get('text', ''), font(44), W - 80)[:7]: d.text((40, y), line, font=font(44), fill=(235, 235, 230)); y += 56
    else:
        bs = H - 80; board = draw_board(step['fen'], step.get('last'), step.get('arrows', []), flip, bs); img.paste(board, (40, 40))
        x0 = bs + 90; d.text((x0, 50), course, font=font(28), fill=(150, 170, 160)); y = 95
        for line in wrap(d, title, font(46, True), W - x0 - 40)[:3]: d.text((x0, y), line, font=font(46, True), fill=(255, 255, 255)); y += 56
        if step.get('san'): d.text((x0, y + 20), step['san'], font=font(64, True), fill=(111, 191, 115)); y += 100
        y += 20
        for line in wrap(d, step.get('text', ''), font(36), W - x0 - 50)[:12]: d.text((x0, y), line, font=font(36), fill=(235, 235, 230)); y += 48
        d.text((x0, H - 60), 'Chess Ascent', font=font(26), fill=(111, 191, 115))
    return img

async def tts_edge(text, voice, out):
    import edge_tts
    await edge_tts.Communicate(text, voice).save(out)

def tts(text, voice, out_base, ff):
    """returns (audio_path, seconds)"""
    if text.strip():
        try:
            mp3 = out_base + '.mp3'; asyncio.run(tts_edge(text, voice, mp3))
            return mp3, probe(mp3, ff)
        except Exception:
            try:
                import pyttsx3
                e = pyttsx3.init(); wav = out_base + '.wav'; e.save_to_file(text, wav); e.runAndWait()
                return wav, probe(wav, ff)
            except Exception: pass
    secs = max(1.2, len(text.split()) / 2.6)
    wav = out_base + '.wav'
    with wave.open(wav, 'w') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(22050); w.writeframes(b'\0\0' * int(22050 * secs))
    return wav, secs

def probe(path, ff):
    r = subprocess.run([ff, '-i', path], capture_output=True, text=True)
    for line in r.stderr.splitlines():
        if 'Duration:' in line:
            h, m, s = line.split('Duration:')[1].split(',')[0].strip().split(':'); return int(h) * 3600 + int(m) * 60 + float(s)
    return 2.0

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('script'); ap.add_argument('--voice', default='en-IN-PrabhatNeural')
    ap.add_argument('--size', default='1920x1080'); ap.add_argument('--vertical', action='store_true'); ap.add_argument('--out')
    a = ap.parse_args()
    L = json.load(open(a.script, encoding='utf-8'))
    W, H = (1080, 1920) if a.vertical else tuple(int(x) for x in a.size.split('x'))
    ff = ffmpeg(); tmp = tempfile.mkdtemp(); segs = []
    flip = L.get('orientation') == 'b'
    for i, st in enumerate(L['steps']):
        img = frame(st, L['title'], L.get('course', ''), W, H, a.vertical, flip); png = os.path.join(tmp, f'f{i:04d}.png'); img.save(png)
        audio, secs = tts(st.get('say', st.get('text', '')), a.voice, os.path.join(tmp, f'a{i:04d}'), ff)
        seg = os.path.join(tmp, f's{i:04d}.mp4')
        subprocess.run([ff, '-y', '-loglevel', 'error', '-loop', '1', '-i', png, '-i', audio, '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'stillimage', '-pix_fmt', 'yuv420p',
                        '-c:a', 'aac', '-ar', '44100', '-ac', '1', '-t', f'{secs + 0.35:.2f}', '-r', '25', seg], check=True)
        segs.append(seg); print(f'step {i + 1}/{len(L["steps"])}  {secs:.1f}s')
    lst = os.path.join(tmp, 'list.txt'); open(lst, 'w').write(''.join(f"file '{s}'\n" for s in segs))
    out = a.out or os.path.splitext(a.script)[0] + ('-vertical' if a.vertical else '') + '.mp4'
    subprocess.run([ff, '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', out], check=True)
    shutil.rmtree(tmp, ignore_errors=True); print('Saved', out)

if __name__ == '__main__': main()
