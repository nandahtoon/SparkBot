import type { BotTransformMode } from '../game/customization';

export interface EditionPose {
  wingFold: number;
  wingSweep: number;
  shoulder: number;
  wristPlate: number;
  reactor: number;
}
const poses: Record<BotTransformMode,EditionPose> = {
  standard:{wingFold:.48,wingSweep:.42,shoulder:.22,wristPlate:.08,reactor:.85},
  drive:{wingFold:.92,wingSweep:1.12,shoulder:.06,wristPlate:.05,reactor:.95},
  flight:{wingFold:.13,wingSweep:.08,shoulder:.76,wristPlate:.56,reactor:1.65},
  work:{wingFold:.68,wingSweep:.78,shoulder:.42,wristPlate:1.02,reactor:1.2}
};
const duration=.62;
export function createEditionTransition() {
  let mode:BotTransformMode='standard',elapsed=duration;
  let start={...poses.standard}, current={...poses.standard};
  function reset(){mode='standard';elapsed=duration;start={...poses.standard};current={...poses.standard};}
  function step(target:BotTransformMode,dt:number):Readonly<EditionPose>{
    if(target!==mode){start={...current};mode=target;elapsed=0;}
    elapsed=Math.min(duration,elapsed+Math.max(0,Math.min(.05,Number.isFinite(dt)?dt:0)));
    const t=elapsed/duration,e=t*t*(3-2*t),end=poses[mode];
    for(const k of Object.keys(current) as (keyof EditionPose)[])current[k]=start[k]+(end[k]-start[k])*e;
    return current;
  }
  return {step,reset};
}
