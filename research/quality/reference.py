"""Independent exact arithmetic and colour geometry; actual JS; no fruit grade inference."""
import json, subprocess, math
from fractions import Fraction as F
cases=[]
def add(fn,args,v):cases.append(dict(fn=fn,args=args,expected=v))
for a,b,h in [(3,4,53.13010235415598),(-3,4,126.86989764584402),(-3,-4,233.13010235415598),(3,-4,306.869897645844),(0,1,90),(0,-1,270),(1,0,0),(-1,0,180),(0,0,None)]:
    add("chroma",[a,b],dict(chroma=math.sqrt(a*a+b*b),hue=h))
for x,y in [([50,3,4],[53,7,4]),([0,0,0],[100,0,0]),([50,-3,-4],[50,0,0]),([50,1,2],[50,1,2])]:
    add("deltaE",x+y,math.dist(x,y))
for a,b in [(100,8),(7,2),(100,0),(100,100)]:
    add("dry",[a,b],float(100*F(b,a)))
    add("fresh",[a,b],float(F(a*b,100)))
for c,m in [(100,150),(80,125),(0,100),(1,7)]:add("amount",[c,m],float(F(c*m,100)))
for c,m,d,n in [(100,100,110,80),(100,100,100,100),(80,125,125,80),(100,100,200,100),(100,100,0,90)]:
    add("retention",[c,m,d,n],float(100*F(d*n,c*m)))
for b,a in [(6,.5),(7,.4),(0,.5)]:add("ratio",[b,a],float(F(str(b))/F(str(a))))
for n,a in [(20,10),(1,3),(0,1)]:add("pressure",[n,a],float(F(n,a)))
# CFTRI original abstract: 25 to 15 percent neutral sugar fraction, relative decline 40%.
# This checks generic relative-loss arithmetic ONLY, not fresh fruit mass or nutritional loss.
for a,b in [(100,90),(25,15),(100,100),(7,2)]:add("loss",[a,b],float(100*F(a-b,a)))
for t,a,b,c in [(100,60,25,10),(7,2,3,1),(100,100,0,0),(100,0,0,100)]:
    add("packout",[t,a,b,c],dict(acceptedPercent=float(100*F(a+b,t)),unclassifiedKg=t-a-b-c))
js="const fs=require('fs'),q=require('./v5/quality5515.js').calc;console.log(JSON.stringify(JSON.parse(fs.readFileSync(0,'utf8')).map(c=>q[c.fn](...c.args))))"
actual=json.loads(subprocess.check_output(["node","-e",js],input=json.dumps(cases).encode()))
errs=[]
def check(x,y):
    if isinstance(y,dict):
        assert isinstance(x,dict) and x.keys()==y.keys(),(x,y)
        for k in y:check(x[k],y[k])
    elif y is None:assert x is None
    else:
        assert isinstance(x,(int,float))
        e=abs(x-y);assert e<=1e-10,(x,y,e);errs.append(e)
assert len(actual)==len(cases)
for c,v in zip(cases,actual):check(v,c["expected"])
print(json.dumps(dict(cases=len(cases),scalar_checks=len(errs),max_abs_error=max(errs),scope="CIE76 geometry, exact fraction fixtures, published CFTRI relative arithmetic; no fruit assay or field validation",comparisons=[dict(**c,actual=v) for c,v in zip(cases,actual)]),indent=2))
