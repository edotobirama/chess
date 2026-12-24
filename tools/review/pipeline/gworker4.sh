#!/bin/bash
# grow worker; one heavy job (grow, lowerlv, deeper) at a time through /tmp/heavy.lock
cd /home/claude/chess/tools/review
while true; do
  [ -f /tmp/gpause ] && { sleep 30; continue; }
  item=$(flock /tmp/gqueue.lock bash -c 'l=$(head -1 /tmp/gqueue.txt); [ -n "$l" ] && sed -i 1d /tmp/gqueue.txt; echo "$l"')
  [ -z "$item" ] && { sleep 30; continue; }
  set -- $item; n=$1; r=$2
  rm -f /tmp/grow_${n}${r}.done
  /tmp/heavy.sh env GROWPKL=/tmp/grow_${n}${r}.pkl python3 -u grow.py $n 1-7 > /tmp/grow_${n}${r}.txt 2>&1
  st=$?
  if [ $st -eq 137 ]; then flock /tmp/gqueue.lock bash -c "(echo '$n $r'; cat /tmp/gqueue.txt) > /tmp/gq2 && mv /tmp/gq2 /tmp/gqueue.txt"; sleep 60; continue; fi
  echo "done $st" > /tmp/grow_${n}${r}.done
  sleep 90   # let other heavy jobs (coverage checks) take the lock
done
