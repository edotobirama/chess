import subprocess, sys
subprocess.run([sys.executable, __import__("os").path.join(__import__("os").path.dirname(__file__), "build.py")], check=True)
"""Before every push: bump the app version and list the files the service worker keeps ready offline.
   python3 tools/release.py   (rewrites the VERSION and CORE lines of sw.js)"""
import os, re
ROOT = os.path.join(os.path.dirname(__file__), '..')
import hashlib
cv = hashlib.sha1(open(os.path.join(ROOT, 'data/courses.js'), 'rb').read()).hexdigest()[:10]
idx = open(os.path.join(ROOT, 'index.html')).read()
core = ['./', 'index.html', 'manifest.json'] + re.findall(r'<(?:script|link)[^>]+(?:src|href)="([^"]+\.(?:js|css|woff2))"', idx)
core += ['data/courses.js?v=' + cv, 'engine/stockfish-19-lite-single.js', 'engine/stockfish-19-lite-single.wasm', 'js/vbot-worker.js', 'js/vbot.js']
core += ['img/icons/' + f for f in sorted(os.listdir(os.path.join(ROOT, 'img/icons'))) if f.endswith('.png')]
core += ['img/pieces/' + f for f in sorted(os.listdir(os.path.join(ROOT, 'img/pieces'))) if f.endswith('.svg')]
core += ['fonts/' + f for f in sorted(os.listdir(os.path.join(ROOT, 'fonts'))) if f.endswith('.woff2')]
core += re.findall(r'src="(app\.min\.js\?v=[^"]+)"', idx)
core = [c for c in dict.fromkeys(core) if c == './' or os.path.exists(os.path.join(ROOT, c.split('?')[0]))]
sw = open(os.path.join(ROOT, 'sw.js')).read()
n = int(re.search(r"chess-app-v(\d+)", sw).group(1)) + 1
sw = re.sub(r"const V = 'chess-app-v\d+';", f"const V = 'chess-app-v{n}';", sw)
sw = re.sub(r"const CORE = \[.*?\];", 'const CORE = ' + repr(core).replace("'", '"') + ';', sw, flags=re.S)
open(os.path.join(ROOT, 'sw.js'), 'w').write(sw)
print('version', n, 'core files', len(core))
