#!/bin/bash
# afterfix.sh <course> <partial json> <force ids, comma, start with x>: coverage check after fixes, then queue a grow round or the validation
cid=$1; part=$2; force=$3
cp $part /tmp/partial_v_$cid.json; echo "$force" > /tmp/force_$cid.txt
f=$(grep -l "^@course $cid\b" /home/claude/chess/tools/course-builder/courses/*.txt | head -1)
cd /home/claude/chess/tools/course-builder && python3 parse_courses.py > /dev/null
o=$(cd ../review && /tmp/heavy.sh timeout 1800 python3 lowerlv.py $cid $f 2>&1 | tail -1); python3 parse_courses.py > /dev/null
n=$(echo "$o" | grep -o "^[0-9]*")
if [ -z "$n" ]; then echo "$cid: coverage check failed: $o"; echo "$(date +%H:%M) AFTERFIX FAILED $cid" >> /tmp/afterfix_failed.log; exit 1; fi
echo "$cid: $o"
if [ "$n" -gt 0 ]; then
  r=$(python3 -c "
import glob,re
rs=[int(m.group(1)) for p in glob.glob('/tmp/grow_${cid}*.done') for m in [re.fullmatch(r'/tmp/grow_${cid}(\d\d)\.done',p)] if m and 50<=int(m.group(1))<=99]
print(max(rs)+1 if rs else 50)")
  flock /tmp/gqueue.lock bash -c "(echo '$cid $r'; cat /tmp/gqueue.txt) > /tmp/gq2 && mv /tmp/gq2 /tmp/gqueue.txt"; echo "queued grow $cid $r"
else
  flock /tmp/vqueue.lock bash -c "echo 'v_$cid $cid $force /tmp/partial_v_$cid.json' >> /tmp/vqueue.txt"; echo "queued validation v_$cid"
fi
