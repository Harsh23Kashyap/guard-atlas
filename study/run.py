import abc,ast,enum,hashlib,itertools,json,sys,types,typing as t
from pathlib import Path
import attr
pin=json.loads(Path('SOURCE_PIN.json').read_text());source=Path('build/symbolic.py').read_text();assert hashlib.sha256(source.encode()).hexdigest()==pin['local_source_hashes']['symbolic.py']
classes={'SymbolicValueType','SymbolicExpr','BinaryExpr','CompareExpr','NegateExpr','AndExpr','OrExpr','SymbolicValue','SymbolicBool','BoolLiteral','SymbolicVariableReference'}
tree=ast.parse(source);selected=[n for n in tree.body if isinstance(n,ast.ClassDef) and n.name in classes];assert len(selected)==len(classes)
module=types.ModuleType('native_guard_classes');sys.modules[module.__name__]=module;ns=module.__dict__;ns.update(abc=abc,enum=enum,t=t,typing=t,attr=attr)
exec(compile(ast.fix_missing_locations(ast.Module(body=[ast.ImportFrom(module='__future__',names=[ast.alias(name='annotations')],level=0)]+selected,type_ignores=[])),'pinned-expression-classes','exec'),ns)
def native(e):
 k=e['kind']
 if k=='bool-literal':return ns['BoolLiteral'](e['literal'])
 if k=='variable-reference':return ns['SymbolicVariableReference'](e['qualified_name'],ns['SymbolicValueType'].BOOL,ns['BoolLiteral'](False))
 if k=='negate-expr':return ns['NegateExpr'](native(e['subExpr']))
 a,b=native(e['lhs']),native(e['rhs']);op=e['operator']
 return ns['AndExpr'](a,b) if op=='&&' else ns['OrExpr'](a,b) if op=='||' else ns['CompareExpr'](a,b,op)
def value(e,v):
 k=e['kind']
 if k=='bool-literal':return e['literal']
 if k=='variable-reference':return v[e['qualified_name']]
 if k=='negate-expr':return not value(e['subExpr'],v)
 a,b=value(e['lhs'],v),value(e['rhs'],v);op=e['operator'];return a and b if op=='&&' else a or b if op=='||' else a==b if op=='==' else a!=b
released=json.loads(Path('study/released-guards.json').read_text());authored=json.loads(Path('study/authored-guards.json').read_text());records=[]
for kind,guards in [('released',released['guards']),('authored',[{'expr':e,'state_names':['S0','S1'],'all_names':['S0','S1','U']} for e in authored])]:
 for i,g in enumerate(guards):
  reduced=native(g['expr']).reduce_vars(g['state_names']).to_dict();hidden=sorted(set(g['all_names'])-set(g['state_names']));rows=[]
  for state in itertools.product([False,True],repeat=len(g['state_names'])):
   fixed=dict(zip(g['state_names'],state));orig=[];projected=[];completions=[]
   for vals in itertools.product([False,True],repeat=len(hidden)):
    env=fixed|dict(zip(hidden,vals));completions.append(env);orig.append(value(g['expr'],env));projected.append(value(reduced,env))
   may,must=any(orig),all(orig);nmay,nmust=any(projected),all(projected)
   rows.append({'state':fixed,'may':may,'must':must,'native_may':nmay,'native_must':nmust,'original_bits':orig,'native_bits':projected,'may_witness':next((c for c,b in zip(completions,orig) if b),None),'not_must_witness':next((c for c,b in zip(completions,orig) if not b),None)})
  records.append({'kind':kind,'id':i,'native_guard':reduced,'rows':rows})
out=Path(sys.argv[1] if len(sys.argv)>1 else 'results/first');out.mkdir(parents=True,exist_ok=True);(out/'records.json').write_text(json.dumps(records,separators=(',',':'))+'\n')
summary={}
for kind in ['released','authored']:
 group=[r for r in records if r['kind']==kind];rows=[row for r in group for row in r['rows']];summary[kind]={'guards':len(group),'retained_valuations':len(rows),'native_may_missed':sum(r['may'] and not r['native_may'] for r in rows),'native_may_added':sum(not r['may'] and r['native_may'] for r in rows),'native_must_false_assurance':sum(r['native_must'] and not r['must'] for r in rows),'native_must_lost':sum(r['must'] and not r['native_must'] for r in rows),'bounds_changed_guards':sum(any(row['may']!=row['native_may'] or row['must']!=row['native_must'] for row in r['rows']) for r in group)}
(out/'summary.json').write_text(json.dumps(summary,indent=2)+'\n');print(json.dumps(summary,indent=2))
