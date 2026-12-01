/** Read-only presentation speed after existing collision/bounds resolution.
 * Never use this to drive physics or mission progression. Clamp tiny numerical
 * drift and malformed samples, and never exceed the requested travel speed.
 */
export function resolvedVisualSpeed(fromX:number,fromZ:number,toX:number,toZ:number,dt:number,requestedSpeed:number):number {
  if(!Number.isFinite(fromX)||!Number.isFinite(fromZ)||!Number.isFinite(toX)||!Number.isFinite(toZ)||!Number.isFinite(dt)||!Number.isFinite(requestedSpeed)||dt<=0||requestedSpeed<=0)return 0;
  const speed=Math.min(requestedSpeed,Math.hypot(toX-fromX,toZ-fromZ)/dt);
  return speed>0.05?speed:0;
}
