#!/bin/bash
# deepen every course in /tmp/deepq.txt, one at a time, then send it into the coverage / validation loops
cd /home/claude/chess/tools/review
while true; do
  cid=$(flock /tmp/deepq.lock bash -c 'l=$(head -1 /tmp/deepq.txt); [ -n "$l" ] && sed -i 1d /tmp/deepq.txt; echo "$l"')
  [ -z "$cid" ] && { sleep 60; continue; }
  echo "$(date +%H:%M) deepen $cid" >> /tmp/deep.log
  timeout 14400 python3 deepen.py $cid 40 >> /tmp/deep.log 2>&1
  python3 -c "
import json; json.dump([c for c in json.load(open('../course-builder/courses.checked.json')) if c['id']=='$cid'], open('/tmp/partial_v_$cid.json','w'))"
  echo x > /tmp/force_$cid.txt
  /tmp/afterfix.sh $cid /tmp/partial_v_$cid.json x >> /tmp/deep.log 2>&1
done
