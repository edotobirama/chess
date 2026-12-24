#!/bin/bash
C=/tmp/pubD.json
cd /home/claude/chess/tools/review
for c in $(cat /tmp/cidsD.txt); do CJ=$C python3 rarity.py $c 2>&1 | tail -1; done
cd ../course-builder && CHECKED=$C python3 emit_courses.py | tail -1
cd /home/claude/chess && export PATH=/tmp/esb/node_modules/.bin:$PATH && python3 tools/release.py | tail -1; echo EMITTED
rm -f /tmp/kn_D.* /tmp/kc_D.*; split -l 60 -d /tmp/keysD_new.txt /tmp/kn_D.; split -l 150 -d /tmp/keysD_chg.txt /tmp/kc_D.
cat > /tmp/playone.sh <<'E2'
case $1 in *kn_D*) export LEVELS=1,2,3,4,5,6,7;; *) export LEVELS=6,7;; esac
echo "$(basename $1) $(timeout 9000 python3 /tmp/t52c.py @$1 2>&1 | grep -v "^ \|Traceback" | tail -6 | tr '\n' ' ')"
E2
ls /tmp/kn_D.* /tmp/kc_D.* | xargs -P 2 -n 1 bash /tmp/playone.sh; echo PLAYDONE
cd /home/claude/chess/tools/review
for k in /tmp/kn_D.* /tmp/kc_D.*; do case $k in *kn_D*) export LEVELS=1,2,3,4,5,6,7;; *) export LEVELS=6,7;; esac
 rm -f /tmp/rv/inputs_it.json; timeout 2500 python3 dumplv.py @$k > /tmp/dl.err 2>&1; INP=/tmp/rv/inputs_it.json node /tmp/claims_flag.js > /tmp/rv/flag_$(basename $k).txt 2>&1; echo "$(basename $k) dumped $(python3 -c "import json;print(len(json.load(open('/tmp/rv/inputs_it.json'))))") flags $(grep -c FLAG /tmp/rv/flag_$(basename $k).txt)"; done; echo CLAIMSDONE
