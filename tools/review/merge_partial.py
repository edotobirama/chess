import json,sys
full=json.load(open('courses.checked.json')); part=json.load(open('/tmp/courses.partial.json'))
ids={c['id'] for c in part}
out=[next(p for p in part if p['id']==c['id']) if c['id'] in ids else c for c in full]
json.dump(out,open('courses.checked.json','w'))
print('merged',ids)
