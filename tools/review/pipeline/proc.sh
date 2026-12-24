#!/bin/bash
# proc.sh <id> <round> "<Name>" <tag>  -> /tmp/skel_<tag>.txt, /tmp/auto_<tag>.txt
cd /home/claude/chess/tools/review
id=$1; r=$2; nm=$3; tag=$4
GROWPKL=/tmp/grow_${id}${r}.pkl python3 skel.py $id > /tmp/skel_$tag.txt 2>/tmp/skel_$tag.err
AUTOIDEA=1 python3 autonote.py $id /tmp/skel_$tag.txt $id "$nm" > /tmp/auto_$tag.txt 2>/tmp/auto_$tag.err
echo done > /tmp/auto_$tag.done
