/** Existing visor assets are mutually exclusive expressions. Presentation only. */
export type VisorExpression = 'cheer'|'shock'|'think'|'wink'|'sad'|'sleepy'|'default';
export function selectVisorExpression(mood:string,celebrating:boolean,touched:boolean,installing:boolean):VisorExpression {
 if(celebrating)return 'cheer';
 if(mood==='surprised'||mood==='nervous')return 'shock';
 if(installing||mood==='build'||mood==='confused'||mood==='scan')return 'think';
 if(mood==='sad')return 'sad';
 if(mood==='sleepy')return 'sleepy';
 if(mood==='happy')return 'cheer';
 if(touched)return 'wink';
 return 'default';
}
/** Retain the existing eye width/depth and use the shared blink clock. */
export function visorEyeHeight(expression:VisorExpression,blinkClose:number):number {
 const close=Number.isFinite(blinkClose)?Math.max(0,Math.min(1,blinkClose)):0;
 const height=expression==='sleepy'?.26:expression==='sad'?.66:1;
 return Math.max(.06,height*(1-close*.94));
}
