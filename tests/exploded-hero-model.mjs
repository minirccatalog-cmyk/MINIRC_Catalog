import assert from 'node:assert/strict';
import {buildAircraft,drawAircraft} from '../src/aircraftModel.ts';
const meshes=buildAircraft();
assert.equal(new Set(meshes.map(m=>m.part)).size,7);
assert.ok(meshes.length>=14);
let drawn=0;
const finite=(...values)=>assert.ok(values.every(Number.isFinite),'finite projected points');
const ctx={clearRect:finite,save(){},restore(){},createRadialGradient(...a){finite(...a);return {addColorStop(){}}},translate:finite,scale:finite,fillRect:finite,beginPath(){},moveTo:finite,lineTo:finite,closePath(){},fill(){drawn++},stroke(){}};
for(const [width,height] of [[320,230],[390,360],[1440,600]]){
 const assembled=drawAircraft(ctx,meshes,width,height,0,.7,.35,'kit');
 assert.ok(assembled.kit&&assembled.prop);
 assert.equal(assembled.motor,undefined,'interior does not bleed out in assembled view');
 const exploded=drawAircraft(ctx,meshes,width,height,1,1.05,.35,'motor');
 assert.equal(Object.keys(exploded).length,7);
 for(const point of Object.values(exploded))finite(...point);
}
assert.ok(drawn>5000);
console.log('PASS: 7 product parts, assembled and exploded states, finite projection across mobile and desktop, Canvas 2D renderer.');
