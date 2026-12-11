"""Check actual USGS executable output against 2013 manual examples.
Database revisions can change results; a mismatch is a review gate, never a
compatibility approval. Fixed absolute tolerances are declared before execution.
"""
import json, math, pathlib, re, sys
p=pathlib.Path(sys.argv[1])
x1=(p/"ex1.out").read_text(errors="replace")
x2=(p/"ex2.out").read_text(errors="replace")
def first(text, pattern):
    m=re.search(pattern,text,re.M)
    if not m: raise ValueError("Missing output: "+pattern)
    value=float(m.group(1))
    if not math.isfinite(value): raise ValueError("Nonfinite output")
    return value
si=r"\s+([-+]?\d+(?:\.\d+)?)\s+"
# Ex1 is the manual's seawater speciation case, not Narwal water.
# Ex2: first batch step at 25 C in pure water, not a fertilizer solution.
start=x2.index("Reaction step 1.")
block=x2[start:]
next_step=re.search(r"Reaction step\s+2\.",block)
if next_step: block=block[:next_step.start()]
values=[
 ("ex1_calcite_SI",first(x1,r"^\s*Calcite"+si),.68,.15),
 ("ex1_gypsum_SI",first(x1,r"^\s*Gypsum"+si),-.64,.15),
 ("ex2_gypsum_SI",first(block,r"^\s*Gypsum"+si),0,.02),
 ("ex2_anhydrite_SI",first(block,r"^\s*Anhydrite"+si),-.30,.10),
 ("ex2_Ca_molality",first(block,r"^\s*Ca\s+([0-9.]+[eE][+-]\d+)\s+[0-9.]+[eE][+-]\d+\s*$"),.01508,.001),
]
rows=[dict(metric=k,actual=v,reference=e,absolute_tolerance=t,passed=abs(v-e)<=t) for k,v,e,t in values]
result={"engine":"USGS PHREEQC 3.8.6-17100","reference":"2013 USGS TM 6-A43 examples 1 and 2","checks":rows,"operational_approval":"HOLD"}
(p/"result.json").write_text(json.dumps(result,indent=2)+"\n")
print(json.dumps(result,indent=2),flush=True)
if not all(r["passed"] for r in rows): sys.exit("Reference mismatch; review version/database differences")
print("PHREEQC reference execution PASS; operational approval HOLD")
