import assert from 'node:assert/strict';
import {createRequire} from 'node:module';const {ship}=createRequire(import.meta.url)('./current-build.cjs');
const {CALIBRATION,OPTIC_GEOMETRY}=ship('weapon-calibration.js');
const {smoothTurn,locomotion}=ship('actor-motion.js');
assert.equal(Object.keys(CALIBRATION).length,28);assert.equal(Object.keys(OPTIC_GEOMETRY).length,5);
for(const [id,s] of Object.entries(CALIBRATION)){for(const k of ['optic','under','muzzle','grip','forend','laser','mag'])assert(s[k].length===3&&s[k].every(Number.isFinite),id+' '+k);assert.equal(s.muzzle[2],s.bounds[0][2]);for(const l of Object.values(s.opticLift||{}))assert(l>0&&l<.1);}
for(const s of Object.values(OPTIC_GEOMETRY)){assert(s.centerY>0&&s.clearHeight>.01&&Number.isFinite(s.rearZ));}
assert.equal(locomotion(0,false).clip,'Idle_Gun');assert.equal(locomotion(1.7,false).clip,'Walk');assert.equal(locomotion(5.2,false).clip,'Run');assert.equal(locomotion(4,true).clip,'Run_Shoot');let a=3.13,b=-3.13;let next=smoothTurn(a,b,1/60);assert(next>a&&next-a<.02);let x=0,y=0;for(let i=0;i<30;i++)x=smoothTurn(x,1,1/30);for(let i=0;i<120;i++)y=smoothTurn(y,1,1/120);assert(Math.abs(x-y)<1e-9);console.log('PASS: 28 calibrated visual profiles, 5 sight aperture profiles, actor clip selection and wrap-safe frame-independent rotation');
