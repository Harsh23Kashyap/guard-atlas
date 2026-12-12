import hashlib,json
from pathlib import Path
released=json.loads(Path('study/released-guards.json').read_text());authored=json.loads(Path('study/authored-guards.json').read_text());records=json.loads(Path('results/first/records.json').read_text());index={'released':[],'packs':{},'authored_count':len(authored),'summary':json.loads(Path('results/first/summary.json').read_text()),'examples':{}}
def pack(name,items):
 b=(json.dumps(items,separators=(',',':'))+'\n').encode();Path('website/packs',name+'.json').write_bytes(b);index['packs'][name]=hashlib.sha256(b).hexdigest()
items=[]
for rec in records[:113]:
 g=released['guards'][rec['id']];item=g|rec;items.append(item);index['released'].append({'id':rec['id'],'label':f'{g["file"]} · {g["category"]}[{g["index"]}]'})
pack('released',items)
for start in range(0,len(authored),256):
 items=[]
 for i in range(start,min(start+256,len(authored))):
  r=records[113+i];items.append(r|{'expr':authored[i],'state_names':['S0','S1'],'all_names':['S0','S1','U']})
  if any(x['may'] and not x['native_may'] for x in r['rows']):index['examples'].setdefault('may_miss',i)
  if any(x['native_must'] and not x['must'] for x in r['rows']):index['examples'].setdefault('must_inflation',i)
 pack(f'authored-{start//256:02}',items)
Path('website/index.json').write_text(json.dumps(index,separators=(',',':'))+'\n')
