import React from 'react';
import type { OceanZone } from '../game/oceanPresentation';

// Compact, offline-safe wayfinding illustrations of existing landmarks.
// Not a playable map or a simulation of mission status.
export function OceanDestinationArt({zone}: {zone: OceanZone}) {
  return (
    <svg data-testid="ocean-destination-art" data-zone={zone} viewBox="0 0 240 72"
      aria-hidden="true" className="block h-16 w-full rounded-lg bg-cyan-950/60">
      <path d="M0 55 Q30 49 60 55 T120 55 T180 55 T240 55 V72 H0Z" fill="#155e75"/>
      <path d="M0 63 Q30 57 60 63 T120 63 T180 63 T240 63" stroke="#67e8f9" strokeOpacity=".45" fill="none"/>
      {zone === 'sampling' && [32,76,120,164,208].map((x,i)=>
        <g key={x} transform={`translate(${x} 42)`}>
          <ellipse cy="12" rx="18" ry="6" fill="#284e68"/>
          <ellipse cy="4" rx="15" ry="8" fill="none" stroke="#fcd34d" strokeWidth="2"/>
          {i===0?<path d="M-10 2Q-8-17 0-5Q8-17 10 2Z" fill="#dff6ff"/>:
           i===1?<path d="M-8 0L-10-19L0-5L5-22L10 0Z" fill="#2dd4bf"/>:
           i===2?<path d="M0 0V-20M0-8L-10-17M0-12L9-21" stroke="#f472b6" strokeWidth="4" strokeLinecap="round"/>:
           i===3?<ellipse cy="-3" rx="10" ry="5" fill="#38bdf8" stroke="#2dd4bf" strokeWidth="3"/>:
           <path d="M-11-8H11L7 3H-7Z" fill="#163952" stroke="#759d9a" strokeWidth="2"/>}
        </g>)}
      {zone === 'reef' && <>
        <path d="M20 55V43H75V30H130V17H184V55Z" fill="#406878"/>
        {[{x:48,y:40},{x:105,y:27},{x:159,y:14}].map(({x,y},i)=>
          <g key={x} transform={`translate(${x} ${y})`}>
            <path d="M0 4V16" stroke="#d2f5ff" strokeWidth="2"/>
            {i===0?<ellipse rx="15" ry="6" fill="none" stroke="#d2f5ff" strokeWidth="2"/>:
             i===1?<path d="M-15 0L-8-6H8L15 0L8 6H-8Z" fill="none" stroke="#d2f5ff" strokeWidth="2"/>:
             <path d="M-15-6H15V6H-15Z" fill="none" stroke="#d2f5ff" strokeWidth="2"/>}
            <path d="M0-12L5-6L0 0L-5-6Z" fill="#ffdc77"/>
          </g>)}
        <path d="M197 55L194 35L206 48L217 26L220 55" fill="#35cccd"/>
      </>}
      {zone === 'signal' && [48,120,192].map((x,i)=>
        <g key={x} transform={`translate(${x} 16)`}>
          <path d="M-24 39V0H24V39" stroke="#79b2ba" strokeWidth="5" fill="none"/>
          <path d="M-20 18H20M-20 28H20" stroke="#ff896b" strokeWidth="3"/>
          {Array.from({length:i+1},(_,k)=><rect key={k} x={(k-i/2)*8-2} y="-7" width="4" height="4" rx="1" fill="#ffd976"/>)}
          <rect x="-8" y="5" width="16" height="12" rx="2" fill="#16334b"/>
          <path d="M-4 8L4 14M4 8L-4 14" stroke="#ff896b" strokeWidth="2"/>
        </g>)}
      {zone === 'beacon' && <>
        <ellipse cx="68" cy="57" rx="29" ry="6" fill="#176e8e"/>
        <rect x="59" y="20" width="18" height="37" rx="2" fill="#fff4df"/>
        <path d="M59 34H77M59 46H77" stroke="#ff927d" strokeWidth="6"/>
        <rect x="55" y="15" width="26" height="9" fill="#fbd36b"/>
        <path d="M51 15L68 4L85 15Z" fill="#176e8e"/>
        <ellipse cx="172" cy="57" rx="35" ry="6" fill="#176e8e"/>
        <rect x="144" y="37" width="56" height="20" rx="2" fill="#fff4df"/>
        <path d="M144 37A28 19 0 0 1 200 37Z" fill="#40c9bc" stroke="#176e8e" strokeWidth="3"/>
        <path d="M172 18V8" stroke="#fff4df" strokeWidth="2"/><circle cx="172" cy="7" r="3" fill="#fbd36b"/>
        <rect x="157" y="44" width="30" height="7" fill="#40c9bc"/>
      </>}
    </svg>
  );
}
