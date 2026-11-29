export const TIDE_DOCK = { x: 0, z: 3.5, name: 'Research dock' } as const;
export const TIDE_SITES = [
  { id: 'shell', x: -8, z: -4, name: 'Shell garden' },
  { id: 'coral', x: 9, z: -5, name: 'Coral fan' },
  { id: 'kelp', x: -11, z: -17, name: 'Kelp grove' },
  { id: 'arch', x: 10, z: -21, name: 'Reef arch' },
  { id: 'star', x: 0, z: -28, name: 'Sea star bed' }
] as const;
export type TideSiteId = typeof TIDE_SITES[number]['id'];
export interface TideSurveyState { readonly scanned: readonly TideSiteId[]; readonly uploaded: boolean }
export type TidePosition = { x: number; y: number; z: number };
export const startTideSurvey = (): TideSurveyState => ({ scanned: [], uploaded: false });
export function allTideSamples(s: TideSurveyState): boolean {
  return s.scanned.length === TIDE_SITES.length && TIDE_SITES.every(site => s.scanned.includes(site.id));
}
const distance = (p: TidePosition, t: {x:number;z:number}) => Math.hypot(p.x-t.x,p.z-t.z);
export function tideGuide(s: TideSurveyState, p: TidePosition) {
  const remaining = TIDE_SITES.filter(t => !s.scanned.includes(t.id));
  const target = remaining.reduce<typeof TIDE_SITES[number] | undefined>((best,t) => !best || distance(p,t)<distance(p,best)?t:best, undefined) ?? TIDE_DOCK;
  const ready = !s.uploaded && distance(p,target)<=2.1 && Math.abs(p.y)<=0.9;
  return { label:target.name, distance:Math.round(distance(p,target)), angle:Math.atan2(target.x-p.x,-(target.z-p.z)), ready, action: remaining.length?'Scan sample':'Upload research' };
}
export function interactTide(s:TideSurveyState,p:TidePosition):TideSurveyState {
  if(s.uploaded || Math.abs(p.y)>0.9)return s;
  if(allTideSamples(s))return distance(p,TIDE_DOCK)<=2.1?{...s,uploaded:true}:s;
  const site=TIDE_SITES.filter(t=>!s.scanned.includes(t.id)).find(t=>distance(p,t)<=2.1);
  return site?{...s,scanned:[...s.scanned,site.id]}:s;
}
