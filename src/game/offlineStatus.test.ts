import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {OfflineBadge} from '../components/OfflineIndicator';

test('offline badge is absent online and inline offline, without claiming cache readiness',()=>{
  assert.equal(renderToStaticMarkup(React.createElement(OfflineBadge,{isOnline:true})),'');
  for(const compact of [true,false]){
    const html=renderToStaticMarkup(React.createElement(OfflineBadge,{isOnline:false,compact}));
    assert.match(html,/role="status"/);
    assert.match(html,/Offline/);
    assert.match(html,/inline-flex/);
    assert.doesNotMatch(html,/\bfixed\b|\babsolute\b|bottom-3|Playable anywhere/);
    assert.equal(html.includes('sr-only'),compact);
  }
});
test('offline status resides in title and HUD, not a global overlay over gameplay',()=>{
  const read=(p:string)=>fs.readFileSync(p,'utf8');
  assert.doesNotMatch(read('src/App.tsx'),/<OfflineIndicator/);
  assert.match(read('src/components/TopHud.tsx'),/<OfflineIndicator compact\s*\/>/);
  assert.match(read('src/components/TitleOverlay.tsx'),/<OfflineIndicator\s*\/>/);
  const hook=read('src/hooks/useOnlineStatus.ts');
  for(const event of ['online','offline','pageshow','visibilitychange']){
    assert.ok(hook.includes("addEventListener('"+event+"', sync)"));
    assert.ok(hook.includes("removeEventListener('"+event+"', sync)"));
  }
  assert.match(hook,/setIsOnline\(window.navigator.onLine\)/);
});
