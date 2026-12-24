#!/bin/bash
# fixgate.sh <gate log>: continue again every line the gate stopped, then check and merge those courses
cd /home/claude/chess/tools/review
python3 - $1 > /tmp/fg.txt <<'PY'
import re,sys,json
base={l['id']:len(l['moves']) for c in json.load(open('/tmp/pub_candidate.json')) for l in c['lines']}; d={}
for x in open(sys.argv[1]):
    m=re.match(r"\s*\((\d+), '(\S+)', '(\S+)', (\d+),",x)
    if m and int(m.group(4))>=base.get(m.group(3),99): d.setdefault(m.group(2),[]).append(m.group(3)+':'+m.group(4))
for c,v in d.items(): print(c,','.join(v))
PY
while read c at; do FORCE=1 python3 tailfix.py $c --at $at < /dev/null | tail -1; /tmp/afterfix.sh $c /tmp/partial_v_$c.json x < /dev/null 2>&1 | tail -1; done < /tmp/fg.txt; echo FIXGATEDONE
