import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PracticeMissionChip } from '../components/PracticeMissionChip';
import { MISSION_PROTOTYPES } from './missionPrototypes';

test('practice HUD shows each named challenge instead of its internal numeric level ID', () => {
  for (const mission of MISSION_PROTOTYPES) {
    const html = renderToStaticMarkup(React.createElement(PracticeMissionChip, {name: mission.name}));
    assert.ok(html.includes('aria-label="Practice: ' + mission.name + '"'));
    assert.ok(html.includes(mission.name));
    assert.ok(!html.includes(String(mission.id)));
    assert.ok(!html.includes('Level '));
  }
});
test('App selects the practice-only chip while normal campaign level UI is retained', () => {
  const app = fs.readFileSync('src/App.tsx', 'utf8');
  const hud = fs.readFileSync('src/components/TopHud.tsx', 'utf8');
  const map = fs.readFileSync('src/components/Modals.tsx', 'utf8');
  assert.ok(app.includes('practiceName={currentLevel.isPrototype ? currentLevel.name : undefined}'));
  assert.ok(hud.includes('practiceName ? <PracticeMissionChip name={practiceName} /> : <div'));
  assert.ok(hud.includes('Level ${levelId}'));
  assert.ok(map.includes('separate from Story Levels 1–24'));
});
