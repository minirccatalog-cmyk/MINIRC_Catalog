import type {Part} from './aircraftModel';

export const FLIGHT_PARTS:Part[]=['kit','motor','prop','esc','battery','servo','receiver'];
export const TOUR_START=.24,TOUR_END=.88,OVERVIEW=.205;
export type FlightFrame={amount:number;focus:Part|null;blend:number;zoom:number;yaw:number;pitch:number;phase:'assembled'|'separating'|'exploded'|'detail'|'reassembling';progress:number};
export const clamp=(v:number)=>Math.min(1,Math.max(0,v));
const smooth=(v:number)=>{const x=clamp(v);return x*x*(3-2*x)};
const zoom:Record<Part,number>={kit:1.40,motor:5.0,prop:2.65,esc:5.2,battery:4.4,servo:5.4,receiver:5.6};
export const zoomForPart=(p:Part)=>zoom[p];
const angle:Record<Part,number>={kit:.72,motor:.63,prop:1.05,esc:.82,battery:.58,servo:.78,receiver:.92};
export const fractionForPart=(p:Part)=>TOUR_START+(FLIGHT_PARTS.indexOf(p)+.50)*(TOUR_END-TOUR_START)/FLIGHT_PARTS.length;
export function flightFrame(v:number):FlightFrame{
 const p=clamp(v);const amount=p<.19?smooth((p-.045)/.145):p>.92?1-smooth((p-.92)/.08):1;
 if(p>=TOUR_START&&p<TOUR_END){
  const step=(p-TOUR_START)/(TOUR_END-TOUR_START)*FLIGHT_PARTS.length,index=Math.min(FLIGHT_PARTS.length-1,Math.floor(step)),t=step-index,focus=FLIGHT_PARTS[index];
  const blend=smooth(t/.22)*(1-smooth((t-.77)/.23));
  return {amount,focus,blend,zoom:1+(zoom[focus]-1)*blend,yaw:.76+(angle[focus]-.76)*blend,pitch:.35+.11*blend,phase:'detail',progress:p};
 }
 return {amount,focus:null,blend:0,zoom:1,yaw:.70+.12*Math.sin(p*Math.PI),pitch:.35,phase:p<.045?'assembled':p<.19?'separating':p<.92?'exploded':'reassembling',progress:p};
}
