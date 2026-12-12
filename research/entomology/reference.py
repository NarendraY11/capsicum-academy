"""Independent comparisons of actual Academy exported JS, no paid service/dependencies."""
import json, subprocess, math, statistics
from fractions import Fraction
from statistics import NormalDist
cases=[]
def check(version,func,args,expected):
    cases.append(dict(version=version,func=func,args=args,expected=expected))
for count,cards,days in [(24,4,3),(5,2,1.5),(0,1,1),(21,3,2)]:
    check(0,"catchRate",[count,cards,days],float(Fraction(count)/(Fraction(cards)*Fraction(str(days)))))
for total,k in [(100,12),(7,1),(9,0),(4,4)]:
    check(0,"infested",[total,k],float(100*Fraction(k,total)))
    check(0,"perOrgan",[k,total],float(Fraction(k,total)))
for a,b in [(0,3),(2,3),(5,2),(4,4)]:
    check(0,"change",[a,b],dict(difference=b-a,percent=None if not a else float(100*Fraction(b-a,a))))
for a,b in [(18,2),(0,2),(2,0)]:
    check(0,"enemyShare",[a,b],float(100*Fraction(b,a+b)))
for t,b,h in [(25,10,12),(5,10,12),(11,10,24)]:
    check(0,"thermalExposure",[t,b,h],float(Fraction(max(0,t-b)*h,24)))
# Numerical inversion of NIST score-test equation, not the closed-form JS formula.
z=NormalDist().inv_cdf(.95)
def bound(n,k,lower):
    x=k/n
    if lower and k==0:return 0.
    if not lower and k==n:return 1.
    l,h=(0.,x) if lower else (x,1.)
    for _ in range(100):
        m=(l+h)/2
        score=(x-m)/math.sqrt(m*(1-m)/n)
        if score>(z if lower else -z):l=m
        else:h=m
    return (l+h)/2
for n,k in [(200,26),(100,12),(1,0),(1,1),(20,4),(25,10)]:
    check(1,"wilson90",[n,k],dict(low=bound(n,k,True),high=bound(n,k,False)))
assert abs(bound(200,26,True)-.09577)<.0000051 # NIST published one-sided 95% lower bound, equivalent lower endpoint
check(1,"pooledRate",[[dict(id="A",count=12,effort=4),dict(id="B",count=8,effort=2)]],dict(count=20,effort=6,rate=float(Fraction(20,6))))
check(1,"cohortBounds",[100,10,5],dict(low=.1,high=.15))
# Published UC IPM definition: one degree above base over 24 hours = one degree-day.
check(1,"thermal",[[dict(id="day",temp=11,hours=24)],10],dict(hours=24,dd=1))
check(1,"thermal",[[dict(id="A",temp=25,hours=12),dict(id="B",temp=15,hours=12)],10],dict(hours=24,dd=10))
for a,b in [([2,4,5],[3,6,5]),([1,2,3,4],[4,5,3,2])]:
    d=[y-x for x,y in zip(a,b)]
    check(1,"paired",[[dict(id=str(i),a=x,b=y) for i,(x,y) in enumerate(zip(a,b))]],dict(n=len(d),mean=statistics.mean(d),sd=statistics.stdev(d),se=statistics.stdev(d)/math.sqrt(len(d))))
js="const fs=require('fs');const q=[require('./v5/entomology5512.js').calc,require('./v5/entomology55121.js').calc];const a=JSON.parse(fs.readFileSync(0,'utf8'));console.log(JSON.stringify(a.map(c=>q[c.version][c.func](...c.args))))"
actual=json.loads(subprocess.check_output(["node","-e",js],input=json.dumps(cases).encode()))
def compare(a,b):
    if isinstance(b,dict):
        assert set(a)==set(b)
        return max(compare(a[k],v) for k,v in b.items())
    if b is None:
        assert a is None
        return 0.
    error=abs(a-b);assert error<=1e-10,(a,b,error)
    return error
errors=[compare(a,c["expected"]) for a,c in zip(actual,cases)]
print(json.dumps(dict(cases=len(cases),max_abs_error=max(errors),published_NIST_lower=bound(200,26,True),scope="synthetic/reference examples; not farm model validation",comparisons=[dict(**c,actual=a) for c,a in zip(cases,actual)]),indent=2))
