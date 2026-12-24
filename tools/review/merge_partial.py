import json, sys
# put freshly validated courses (from /tmp/courses.partial.json) into courses.checked.json, in the order of courses.json; new courses are added
full=json.load(open('courses.checked.json')); part=json.load(open(sys.argv[1] if len(sys.argv)>1 else '/tmp/courses.partial.json'))
order=[c['id'] for c in json.load(open('courses.json'))]
by={c['id']:c for c in full}
for p in part: by[p['id']]=p
json.dump([by[i] for i in order if i in by],open('courses.checked.json','w'))
print('merged',{p['id'] for p in part})
