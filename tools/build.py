"""Build index.html from dev.html: every script between APP:BEGIN and APP:END goes into one minified file,
   app.min.js (configuration files stay separate so they can be edited). Called by tools/release.py.
   Minifies with esbuild when it is installed (npm i -g esbuild); otherwise the files are simply joined."""
import os, re, shutil, subprocess, hashlib
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SEPARATE = {'data/cloud-config.js', 'data/premium-config.js'}
dev = open(os.path.join(ROOT, 'dev.html'), encoding='utf-8').read()
a, b = dev.index('<!-- APP:BEGIN'), dev.index('<!-- APP:END -->')
block = dev[a:b]
srcs = re.findall(r'<script src="([^"]+)"></script>', block)
keep = [s for s in srcs if s in SEPARATE]
parts = []
for s in srcs:
    if s in SEPARATE: continue
    code = open(os.path.join(ROOT, s), encoding='utf-8').read()
    parts.append(f'/* {s} */\n' + code.rstrip() + '\n;\n')
joined = ''.join(parts)
cv = hashlib.sha1(open(os.path.join(ROOT, 'data/courses.js'), 'rb').read()).hexdigest()[:10]
assert joined.count("courses: 'data/courses.js'") == 1; joined = joined.replace("courses: 'data/courses.js'", f"courses: 'data/courses.js?v={cv}'")
# how many lessons the list must have: a list from another version is noticed by the app, which then fetches everything new
nl = open(os.path.join(ROOT, 'data/courses.js'), encoding='utf-8').read().count('"moves":"')
assert joined.count('coursesN: 0,') == 1; joined = joined.replace('coursesN: 0,', f'coursesN: {nl},')
raw = os.path.join(ROOT, 'app.js'); open(raw, 'w', encoding='utf-8').write(joined)
out = os.path.join(ROOT, 'app.min.js')
esb = shutil.which('esbuild') or next((p for p in ['/tmp/esb/node_modules/.bin/esbuild', os.path.join(ROOT, 'node_modules/.bin/esbuild')] if os.path.exists(p)), None)
if esb:
    subprocess.run([esb, raw, '--minify-whitespace', '--minify-syntax', '--target=es2020', '--charset=utf8', '--log-level=warning', '--outfile=' + out], check=True)
else:
    shutil.copy(raw, out)
os.remove(raw)
h = hashlib.sha1(open(out, 'rb').read()).hexdigest()[:10]
tags = ''.join(f'<script src="{s}"></script>\n' for s in keep) + f'<script src="app.min.js?v={h}"></script>\n'
html = dev[:a] + '<!-- built by tools/build.py from dev.html: edit dev.html, not this file -->\n' + tags + dev[b + len('<!-- APP:END -->') + 1:]
open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8').write(html)
print(f'app.min.js: {len(srcs) - len(keep)} files, {len(joined) // 1024} KB -> {os.path.getsize(out) // 1024} KB' + ('' if esb else ' (not minified: esbuild not found)'))
