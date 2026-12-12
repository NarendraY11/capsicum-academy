"""Independent reference tests of actual Academy JS (standard library, free)."""
import json, subprocess, itertools, collections
from fractions import Fraction as F
cases=[]
def add(fn,args,expected):
    cases.append(dict(fn=fn,args=args,expected={k:float(v) for k,v in expected.items()}))
for a,b in itertools.product(("AA","Aa","aa"),repeat=2):
    counts=collections.Counter("".join(sorted(x)) for x in itertools.product(a,b))
    add("cross",[a,b],{g:F(counts[g],4) for g in ("AA","Aa","aa")})
gametes=list(itertools.product("Aa","Bb"))
counts=collections.Counter(("A_" if "A" in (x[0],y[0]) else "aa")+("B_" if "B" in (x[1],y[1]) else "bb") for x,y in itertools.product(gametes,repeat=2))
for t in (16,160,7):
    add("dihybrid",[t],{k:F(counts[k]*t,16) for k in ("A_B_","A_bb","aaB_","aabb")})
for a,b,c in [(20,50,30),(1,0,0),(0,5,0),(0,0,2),(1,2,5)]:
    alleles="AA"*a+"Aa"*b+"aa"*c
    add("alleles",[a,b,c],dict(p=F(alleles.count("A"),len(alleles)),q=F(alleles.count("a"),len(alleles)),observedHeterozygote=F(b,a+b+c)))
for r,t in [(50,1000),(1,7),(0,9),(3,5)]:
    add("recomb",[r,t],dict(observedFraction=F(r,t)))
for a,b,h in [(3,4,5),(5,3,4),(0,4,3),(5,5,5)]:
    m=F(a+b,2);add("heterosis",[a,b,h],dict(midParent=m,midPercent=100*(F(h,m)-1),betterPercent=100*(F(h,max(a,b))-1)))
for t,k in [(100,90),(7,2),(1,0),(3,3)]:
    add("germination",[t,k],dict(normalPercent=100*F(k,t)))
for t,k,a in [(100,90,72),(7,5,2),(5,5,0)]:
    add("acceptance",[t,k,a],dict(conditionalPercent=100*F(a,k),overallPercent=100*F(a,t)))
# UC Davis published four-class observed counts, exact uncorrected Pearson formula.
for obs,w in [([315,108,101,32],[9,3,3,1]),([30,10],[3,1]),([20,20,20],[1,1,1]),([30,20],[1,1])]:
    ex=[F(sum(obs)*x,sum(w)) for x in w]
    stat=sum((F(x)-e)**2/e for x,e in zip(obs,ex))
    if obs[0]==315:assert abs(float(stat)-.470024)<.000001
    add("chi",[obs,w],dict(statistic=stat,df=len(obs)-1))
for a,b,c,d in [(3,4,5,3),(4,4,7,7),(1,3,4,7)]:
    add("gxe",[a,b,c,d],dict(env1BminusA=b-a,env2BminusA=d-c,interaction=a+d-b-c))
js="const fs=require('fs'),q=require('./v5/genetics5514.js').calc;console.log(JSON.stringify(JSON.parse(fs.readFileSync(0,'utf8')).map(c=>q[c.fn](...c.args))))"
actual=json.loads(subprocess.check_output(["node","-e",js],input=json.dumps(cases).encode()))
errs=[]
for c,v in zip(cases,actual):
    assert isinstance(v,dict) and set(v)==set(c["expected"]),(c,v)
    for k,e in c["expected"].items():
        err=abs(v[k]-e);assert err<=1e-10,(c,v,err);errs.append(err)
print(json.dumps(dict(cases=len(cases),scalar_checks=len(errs),max_abs_error=max(errs),scope="Published pea counts and linkage example; other fixtures synthetic; no pepper field calibration",comparisons=[dict(**c,actual=v) for c,v in zip(cases,actual)]),indent=2))
