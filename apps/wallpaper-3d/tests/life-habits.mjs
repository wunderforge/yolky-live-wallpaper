
import assert from 'node:assert/strict';
import {createLifeHabits} from '../web/src/planet/life-habits.js';
const key=new Map(),store={getItem:k=>key.get(k),setItem:(k,v)=>key.set(k,v)};
let n=1700000000;
const h=createLifeHabits({store,seconds:n,random:()=>0.8});
assert.equal(h.choose(n,{hasFriend:true,friend:.9}),'friend');
h.mark('friend',n);assert.notEqual(h.choose(n+15,{hasFriend:true,friend:.9}),'friend');
const r=createLifeHabits({store,seconds:n+30,random:()=>.9});
assert.ok(r.recent('friend',n+31));assert.equal(r.choose(n+481,{hasFriend:true,friend:1}),'friend');
assert.notEqual(r.choose(n,{hasFriend:true,friend:.1}),'friend');
assert.equal(r.choose(n,{nearDeer:true,deer:1}),'visitors');
r.mark('visitors',n);assert.notEqual(r.choose(n+18,{nearDeer:true,deer:1}),'visitors');
r.mark('pounce',n);assert.ok(r.recent('snow-edge',n+10));
assert.ok(r.reading(n,{dark:.65,flame:.8,wind:.22,calendarWindow:true}));
assert.ok(!r.reading(n,{dark:.65,flame:.3,wind:.22,calendarWindow:true}));
assert.ok(!r.reading(n,{dark:.65,flame:.8,wind:.82,calendarWindow:true}));
assert.ok(!r.reading(n,{dark:.28,flame:.8,wind:.22,calendarWindow:true}));
r.mark('read',n);assert.ok(!r.reading(n+20,{dark:.65,flame:.8,wind:.22,calendarWindow:true}));
assert.ok(createLifeHabits({store:{getItem:()=>'{"future":"corrupt"}'},seconds:n}).snapshot().length===0);
console.log('PASS life habits: opportunity vs quiet, observed resources, cross-recreate memory, corrupt data, cooldown families.');

