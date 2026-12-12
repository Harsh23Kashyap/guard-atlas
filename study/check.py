import itertools,json,sys
from pathlib import Path
root=Path(sys.argv[1] if len(sys.argv)>1 else 'results/first');released=json.loads(Path('study/released-guards.json').read_text())['guards'];authored=json.loads(Path('study/authored-guards.json').read_text());records=json.loads((root/'records.json').read_text());assert len(records)==113+7265
# Evaluate all completions simultaneously with integer bit-vectors.
def bits(e,masks,universe):
 k=e['kind']
 if k=='bool-literal':return universe if e['literal'] else 0
 if k=='variable-reference':return masks[e['qualified_name']]
 if k=='negate-expr':return universe^bits(e['subExpr'],masks,universe)
 a,b=bits(e['lhs'],masks,universe),bits(e['rhs'],masks,universe);op=e['operator']
 return a&b if op=='&&' else a|b if op=='||' else universe^(a^b) if op=='==' else a^b
for rec in records:
 g=released[rec['id']] if rec['kind']=='released' else {'expr':authored[rec['id']],'state_names':['S0','S1'],'all_names':['S0','S1','U']}
 hidden=sorted(set(g['all_names'])-set(g['state_names']));states=list(itertools.product([False,True],repeat=len(g['state_names'])));assert len(rec['rows'])==len(states)
 for row,state in zip(rec['rows'],states):
  envs=[dict(zip(g['state_names'],state))|dict(zip(hidden,h)) for h in itertools.product([False,True],repeat=len(hidden))];n=len(envs);universe=(1<<n)-1;masks={name:sum(int(env[name])<<i for i,env in enumerate(envs)) for name in g['all_names']};a=bits(g['expr'],masks,universe);b=bits(rec['native_guard'],masks,universe)
  assert row['state']==dict(zip(g['state_names'],state));assert row['original_bits']==[bool(a>>i&1) for i in range(n)];assert row['native_bits']==[bool(b>>i&1) for i in range(n)]
  assert (row['may'],row['must'],row['native_may'],row['native_must'])==(bool(a),a==universe,bool(b),b==universe)
  assert row['may_witness']==next((env for i,env in enumerate(envs) if a>>i&1),None)
  assert row['not_must_witness']==next((env for i,env in enumerate(envs) if not (a>>i&1)),None)
summary=json.loads((root/'summary.json').read_text())
for kind in ['released','authored']:
 group=[r for r in records if r['kind']==kind];flat=[row for r in group for row in r['rows']];s=summary[kind];assert s['guards']==len(group) and s['retained_valuations']==len(flat)
 for key,condition in {'native_may_missed':lambda r:r['may'] and not r['native_may'],'native_may_added':lambda r:not r['may'] and r['native_may'],'native_must_false_assurance':lambda r:r['native_must'] and not r['must'],'native_must_lost':lambda r:r['must'] and not r['native_must']}.items():assert s[key]==sum(map(condition,flat))
 assert s['bounds_changed_guards']==sum(any(r['may']!=r['native_may'] or r['must']!=r['native_must'] for r in record['rows']) for record in group)
print('Independent bit-vector checker passed all7378guards, truth vectors, bounds, witnesses and aggregate counts')
