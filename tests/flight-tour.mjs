import assert from 'node:assert/strict';
import {flightFrame,fractionForPart,FLIGHT_PARTS,OVERVIEW} from '../src/flightTour.ts';
import {buildAircraft,drawAircraft,partTarget} from '../src/aircraftModel.ts';
const model=buildAircraft();
assert.equal(flightFrame(0).amount,0);
assert.equal(flightFrame(OVERVIEW).amount,1);
assert.equal(flightFrame(1).amount,0);
assert.deepEqual(FLIGHT_PARTS.map(part=>flightFrame(fractionForPart(part)).focus),FLIGHT_PARTS);
let last=0;
for(const part of FLIGHT_PARTS){const p=fractionForPart(part),f=flightFrame(p);assert.ok(p>last&&p<.88);last=p;assert.equal(f.amount,1);assert.equal(f.blend,1);assert.ok(f.zoom>1)}
const finite=(...v)=>assert.ok(v.every(Number.isFinite));
const ctx={clearRect:finite,save(){},restore(){},createRadialGradient(...a){finite(...a);return{addColorStop(){}}},translate:finite,scale:finite,fillRect:finite,beginPath(){},moveTo:finite,lineTo:finite,closePath(){},fill(){},stroke(){}};
for(const [w,h] of [[320,230],[390,360],[1440,600]])for(const part of FLIGHT_PARTS){const f=flightFrame(fractionForPart(part));const a=drawAircraft(ctx,model,w,h,1,f.yaw,f.pitch,part,{target:partTarget(model,part,1),zoom:f.zoom,blend:1,focus:part});assert.ok(a[part]);assert.ok(Math.abs(a[part][0]-w/2)<.001);assert.ok(Math.abs(a[part][1]-h*.53)<.001)}
console.log('PASS: chronological seven-item zoom tour, exploded throughout all closeups, centered cameras all widths, final assembly.');
