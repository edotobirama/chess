#!/bin/bash
# validation worker: lines "<tag> <ids,comma> [ONLYLINES] [PREVFILE]" from /tmp/vqueue.txt, one at a time
cd /home/claude/chess/tools/course-builder
while [ ! -f /tmp/val_qgf.done ]; do sleep 30; done
while true; do
  item=$(flock /tmp/vqueue.lock bash -c 'l=$(head -1 /tmp/vqueue.txt); [ -n "$l" ] && sed -i 1d /tmp/vqueue.txt; echo "$l"')
  [ -z "$item" ] && { sleep 30; continue; }
  set -- $item; tag=$1; ids=$2; ol=${3:-}; pv=${4:-}
  while pgrep -f "validate.py" > /dev/null; do sleep 20; done
  rm -f /tmp/val_$tag.done
  ONLYLINES=$ol PREV=$pv ONLY=$ids python3 -u validate.py > /tmp/val_$tag.txt 2>&1
  cp /tmp/courses.partial.json /tmp/partial_$tag.json
  echo done > /tmp/val_$tag.done
done
