import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {makeAlpineAtlas, ALPINE_RADIUS} from '../web/src/planet/alpine-atlas.js';

const A=makeAlpineAtlas(),{metres,loop,branch,routes:{ridge,valley}}=A;
assert.equal(A.radius, ALPINE_RADIUS);
assert.equal(A.radius,16.05);
const close=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<eps,`${a} vs ${b}`);
close(loop.length,97.32,.01);
close(A.bridge,90.27,.01);
close(A.junction,51.22,.01);
close(metres(loop.read(A.junction),branch.read(0)),0);
close(metres(loop.read(-.2),loop.read(loop.length-.2)),0);
assert.ok(A.waterClearance(branch.read(branch.length))<.30);
for(const p of [ridge,valley]){
  close(metres(A.nodes.market.n,p.read(0)),0);
  close(metres(A.anchors['valley.saddle'].n,p.read(p.length)),0);
}
assert.ok(valley.length-ridge.length>2.9);
for(let s=.65;s<ridge.length-.65;s+=.05)
  assert.ok(valley.nearest(ridge.read(s)).m>.26,'outbound routes overlap away from fork');

const grades={};
for(const [name,p] of Object.entries(A.routes)){
  let max=0,previous;
  const n=new Vector3(),pos=new Vector3(),forward=new Vector3();
  for(let i=0;i<=Math.ceil(p.length/.01);i++){
    const s=Math.min(i*.01,p.length);
    A.trailBed(p,s,n,pos,forward);
    const h=pos.length()-A.radius;
    if(previous)max=Math.max(max,Math.abs(h-previous.h)/(s-previous.s));
    previous={s,h};
    close(n.dot(forward),0);close(forward.length(),1);
    const cross=forward.clone().cross(n);
    for(const lane of [-.12,0,.12]){
      const q=A.sample(n.clone().addScaledVector(cross,lane/A.radius).normalize());
      if(q.waterClearance<=0){
        assert.ok(p===loop&&A.deckAt(s)>0,'unbridged crossing');
        assert.ok(h-q.waterHeight>.05,'deck not above water across whole width');
      }
    }
  }
  grades[name]=Number(max.toFixed(4));assert.ok(max<.26,`${name} steep grade ${max}`);
}

// Trace every channel, including confluences, with the same field used by meshes.
for(const p of [A.river,...A.rills]){
  let previous=Infinity;
  for(let i=0;i<=Math.ceil(p.length/.02);i++){
    const q=A.sample(p.read(i*.02));
    assert.ok(q.waterHeight<=previous+1e-10,'uphill water');
    assert.ok(q.waterClearance<0 && q.height<q.waterHeight,'dry bed');
    previous=q.waterHeight;
  }
}
for(const p of A.rills)close(A.river.nearest(p.read(p.length)).m,0);
for(const [n,r] of [[A.lake,1.04],[A.pond,.425]]){
  const level=A.sample(n).waterHeight;
  const rim=[];
  for(let k=0;k<24;k++){
    const tangent=new Vector3(0,1,0).cross(n).normalize().applyAxisAngle(n,k*Math.PI/12);
    const q=A.sample(n.clone().addScaledVector(tangent,.51*r/A.radius).normalize());
    rim.push(A.waterClearance(n.clone().addScaledVector(tangent,r/A.radius).normalize()));
    assert.ok(q.waterClearance<0);close(q.waterHeight,level);
  }
  assert.ok(Math.max(...rim)-Math.min(...rim)>.33*r);
}
const cover={};let peak=0;
for(let i=0;i<16384;i++){
  const n=A.toN([i*137.507764,Math.asin((2*i+1)/16384-1)*180/Math.PI]);
  const q=A.sample(n);
  close(q.grass+q.snow+q.rock,1);
  close(A.height(n),q.height);
  assert.ok(q.height<=A.maxHeight && q.height>-.3);
  assert.ok(Number.isFinite(q.waterHeight+q.waterClearance+q.pathDistance));
  cover[q.kind]=(cover[q.kind]||0)+1;
  peak=Math.max(peak,q.height);
}
assert.ok(peak>3.4 && cover.meadow>2200 && cover.rock>500 && cover.water>120 && cover.snow>6500);
assert.equal(A.sample(A.nodes.home.n).snow,1);
assert.equal(A.sample(A.nodes.pasture.n).grass,1);
for(let lat=-90;lat<=90;lat+=.5){
  const a=A.sample(A.toN([-180,lat])),b=A.sample(A.toN([180,lat]));
  for(const key of ['height','waterClearance','pathDistance','grass','rock','snow'])close(a[key],b[key]);
}
for(const lat of [-90,90])close(A.height(A.toN([0,lat])),A.height(A.toN([120,lat])));
console.log('Alpine atlas:',{grades,cover,peak});
