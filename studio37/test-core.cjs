// Run: node studio37/test-core.cjs
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const window={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'core.js'),'utf8'),{window});
let count=0;(function regression(A,check){
const eq=(x,y,t=1e-8)=>Math.abs(x-y)<t,throws=f=>{try{f();return false}catch{return true}};
const p=[[0,0],[100,0],[100,161.874],[0,161.874]],notch=[[0,0],[10,0],[10,10],[6,10],[6,4],[4,4],[4,10],[0,10]];
check("four acre area",eq(A.area(p),16187.4));check("perimeter",eq(A.perimeter(p),523.748));check("reject bow tie",throws(()=>A.polygon([[0,0],[10,10],[0,10],[10,0]])));check("reject duplicate vertices",throws(()=>A.polygon([[0,0],[10,0],[10,0],[10,10],[0,10]])));check("inside rectangle",A.fits(p,{x:5,y:5,w:25,h:40}));check("edge aligned valid",A.fits(p,{x:0,y:0,w:100,h:161.874}));check("reject outside",!A.fits(p,{x:-1,y:0,w:5,h:5}));check("concave notch regression",!A.fits(notch,{x:2,y:4,w:6,h:6}));check("concave valid arm",A.fits(notch,{x:0,y:0,w:4,h:10}));check("overlapping zones",A.overlap({x:0,y:0,w:5,h:5},{x:4,y:4,w:2,h:2}));check("touching zones",!A.overlap({x:0,y:0,w:5,h:5},{x:5,y:0,w:2,h:2}));check("geographic input",A.geo("26.3,80.5\n26.3,80.501\n26.301,80.501\n26.301,80.5").points.length===4);
check("reject remote projection",throws(()=>A.geo("26,80\n26,81\n27,81")));
const b=A.beds({w:25,h:40},{edge:1,bed:1,aisle:.5,rows:2,spacing:.4,stems:2,emitters:1,flow:2,zoneCount:4});check("beds count",b.count===15);check("plants",b.plants===2850);check("stems",b.stems===5700);check("peak flow",b.peakFlow===1520);check("laterals",b.laterals===1140);
const e=A.eto({t:25,rn:12,g:0,u:2,es:3.167,ea:1.9,pressure:101.3});check("ETo plausible numeric",e.et0>3&&e.et0<6);check("reject negative VPD",throws(()=>A.eto({t:25,rn:12,g:0,u:2,es:1,ea:2,pressure:101.3})));
const wat=A.bucket({days:30,capacity:25,initial:10,demand:4,rain:0,irrigA:3,irrigB:5});check("water conservation A",eq(wat.a.residual,0));check("water conservation B",eq(wat.b.residual,0));check("water deficit contrast",wat.a.shortfall>wat.b.shortfall);
const c=A.thermal({outside:30,solar:500,transmission:.6,floor:1000,cover:1500,u:5,volume:4000,ach:20,latent:50000});check("heat balance",eq((c.conduct+c.vent)*(c.inside-30),250000,1e-6));
const n=A.nutrient({volume:500,source:20,target:100,mass:100,fraction:20,drain:100,drainConc:50});check("ion mass",eq(n.total,30)&&eq(n.concentration,60)&&eq(n.gap,20)&&eq(n.residual,25));
const tr=A.trial(["A","B","C","D"],4,42);check("16 independent plots",tr.length===16);check("balanced blocks",[1,2,3,4].every(b=>new Set(tr.filter(r=>r.block===b).map(r=>r.treatment)).size===4));check("deterministic seed",JSON.stringify(tr)===JSON.stringify(A.trial(["A","B","C","D"],4,42)));
const m=A.compare([{observed:1,predicted:2},{observed:3,predicted:2}]);check("bias / MAE / RMSE / NSE",m.bias===0&&m.mae===1&&m.rmse===1&&m.nse===0);check("constant observations NSE undefined",A.compare([{observed:2,predicted:1},{observed:2,predicted:3}]).nse===null);
const mask=A.mask(new Uint8ClampedArray([0,255,0,255,255,0,0,255,0,0,0,0]),35);check("image mask transparent pixels excluded",mask.n===1&&mask.total===2&&mask.percent===50);
const budget=A.budget({capex:1700000,opex:350000,contingency:10,working:150000,paidKg:8000,price:55,allocation:173000});check("finance full margin",budget.full===-83000&&budget.cash===2370000&&eq(budget.breakEven,65.375));
})(window.CAP37,(name,ok)=>{assert.ok(ok,name);count++;console.log('PASS '+name)});console.log(count+' regression checks passed');
