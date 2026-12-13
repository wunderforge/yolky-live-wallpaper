
import assert from 'node:assert/strict';
import {household} from '../web/src/planet/snow-household.js';
const time=()=>new Date('2026-12-15T12:00:00.000Z');
const newFarm=()=>household({proof:true,store:null,random:()=>.5,now:time});
const one=newFarm();one.skip(28*60);assert.equal(one.choose(false),'','a single work break is not enough to force a drink');
one.went('window-watch');one.went('window-watch');assert.equal(one.choose(false),'','quiet watching is not an excursion');
one.went('scent');one.went('friend');assert.equal(one.choose(false),'water','active outings can make a drink relevant');
one.went('water');assert.equal(one.choose(false),'','the actual drink pays only once');
const away=newFarm();away.skip(3*3600);assert.equal(away.choose(false),'water','long absence retains care priority');
const active=newFarm();for(let i=0;i<4;i++)active.went('scent');
assert.equal(active.choose(false),'water','active dog does not need a wall-clock wait for water');
console.log('PASS ordinary gaps, genuine thirst, actual drink completion and calm breaks.');

