"""Independent arithmetic: exact fractions; actual JS; no local response model."""
import json, subprocess
from fractions import Fraction as F
cases=[]
def add(fn,args,expected):cases.append(dict(fn=fn,args=args,expected=float(expected)))
for a,b,c in [(8,10,2),(2,2.5,.5),(2,10,2),(10,10,2)]:
    a,b,c=map(lambda x:F(str(x)),(a,b,c));add("rwc",[float(a),float(b),float(c)],100*(a-c)/(b-c))
for a,b,c in [(30,100,0),(35,105,5),(5,10,5),(8,8,2)]:add("leakage",[a,b,c],100*F(a-c,b-c))
for a,b in [(200,1000),(0,7),(3,7),(7,7)]:
    for fn in ("fvfm","psii"):add(fn,[a,b],F(b-a,b))
for n,k in [(100,57),(100,14),(7,3),(5,0),(5,5)]:add("retention",[n,k],100*F(k,n))
# Erickson & Markhart indexed Figure 1a reports rounded 57% and 14%; arithmetic only.
add("change",[57,14],100*F(14-57,57))
for a,b,c in [(80,40,70),(80,40,90),(80,40,30)]:add("recovery",[a,b,c],F(c-b,a-b))
for t,b,h in [(35,30,6),(20,30,6),(31,30,24)]:add("heat",[t,b,h],max(0,t-b)*h)
for a,b,c,d in [(100,80,90,60),(5,7,8,10),(10,3,2,1)]:add("interaction",[a,b,c,d],d-b-c+a)
js="const fs=require('fs'),q=require('./v5/stress5513.js').calc;console.log(JSON.stringify(JSON.parse(fs.readFileSync(0,'utf8')).map(c=>q[c.fn](...c.args))))"
actual=json.loads(subprocess.check_output(["node","-e",js],input=json.dumps(cases).encode()))
errors=[]
for c,a in zip(cases,actual):
    assert isinstance(a,(int,float)),(c,a)
    e=abs(a-c["expected"]);assert e<=1e-10,(c,a,e);errors.append(e)
print(json.dumps(dict(cases=len(cases),max_abs_error=max(errors),scope="published formula and rounded reported fruit-set means plus synthetic arithmetic; no farm inference",comparisons=[dict(**c,actual=a) for c,a in zip(cases,actual)]),indent=2))
