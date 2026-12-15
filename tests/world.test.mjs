import assert from 'node:assert/strict';import {spawns,blocked,path,clearLine,objects,floorAt} from '../src/world.js';
for(const p of [...spawns.blue,...spawns.red]){assert(!blocked(...p));for(const q of [[0,0],...spawns.red,...spawns.blue])assert(path(...p,...q).length>0);}
for(const o of objects.filter(x=>x.y===0))assert(blocked(o.x,o.z));assert(!blocked(0,-21));assert(!blocked(0,21));assert(!clearLine(-33,0,-19,0));assert(floorAt(-29,-10.4,1.55)>1.5);assert(floorAt(-29,-10.4,0)===0);console.log('PASS: spawns, routes, cover, open tunnel interiors, ramp height');
