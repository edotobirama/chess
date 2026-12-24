#!/bin/bash
# run a memory-heavy job when one of two slots is free: heavy.sh <command...>; a job killed for memory runs again (3 tries)
for try in 1 2 3; do
  while true; do
    got=
    for s in 1 2; do
      exec {fd}>/tmp/heavy$s.lock
      if flock -n $fd; then got=$s; break; fi
      exec {fd}>&-
    done
    [ -n "$got" ] && break
    sleep 5
  done
  "$@"; st=$?; flock -u $fd
  [ $st -ne 137 ] && exit $st
  sleep 60
done
exit $st
