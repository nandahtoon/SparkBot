/** Visual-only locomotion clock. Integrate angular velocity rather than
 * multiplying absolute session time by current speed (which jumps phase).
 * Shared by the existing arm and leg poses; no simulation or save state.
 */
const TAU = Math.PI * 2;
export function advanceLocomotionPhase(phase:number,speed:number,dt:number,moving:boolean):number {
 const normalized=Number.isFinite(phase)?((phase%TAU)+TAU)%TAU:0;
 if(!moving||!Number.isFinite(dt)||dt<=0)return normalized;
 const rate=Math.max(8,Math.min(22,Number.isFinite(speed)?Math.max(0,speed)*1.05:8));
 return (normalized+rate*Math.min(.05,dt))%TAU;
}
export function locomotionSwing(phase:number,limbIndex:number):number {
 return Math.sin(phase+limbIndex*Math.PI);
}
