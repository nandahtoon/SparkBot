import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatVoiceRegistryModule,
  OFFLINE_VOICE_CLIPS,
  validateVoiceClipDefs
} from './voiceScript';
import { GENERATED_VOICE_CLIPS } from './generatedVoiceClips';
import {
  getRegisteredVoiceClipCount,
  getVoiceClipUrl,
  registerVoiceManifest
} from './readAloud';

test('offline child voice script defines unique valid cues matching app speech IDs', () => {
  assert.deepEqual(validateVoiceClipDefs(OFFLINE_VOICE_CLIPS), []);

  const ids = new Set(OFFLINE_VOICE_CLIPS.map((c) => c.id));
  assert.ok(ids.has('settings_voice_test'));

  // All 7 Mission 1 tutorial steps used by GuidedTutorialOverlay
  for (const stepId of [
    'tut_build_budget',
    'tut_build_wheels',
    'tut_build_laser',
    'tut_build_next_phase',
    'tut_code_add_move',
    'tut_code_rail_review',
    'tut_code_run'
  ]) {
    assert.ok(ids.has(stepId), `Missing tutorial clip id: ${stepId}`);
  }

  // All 24 main story mission voice cues used by TopHud
  for (let i = 1; i <= 24; i++) {
    assert.ok(ids.has(`mission_voice_${i}`), `Missing mission clip id: mission_voice_${i}`);
  }
});

test('voice registry formatter outputs deterministic static TS module', () => {
  const emptyMod = formatVoiceRegistryModule({});
  assert.match(emptyMod, /export const GENERATED_VOICE_CLIPS: Record<string, string> = \{\};/);

  const populatedMod = formatVoiceRegistryModule({
    tut_build_wheels: '/audio/voice/tut_build_wheels.wav',
    settings_voice_test: '/audio/voice/settings_voice_test.wav'
  });
  assert.ok(populatedMod.indexOf('"settings_voice_test"') < populatedMod.indexOf('"tut_build_wheels"'));
  assert.match(populatedMod, /"\/audio\/voice\/tut_build_wheels\.wav"/);
});

test('readAloud supports bulk offline voice manifest registration without breaking empty default', () => {
  assert.equal(typeof GENERATED_VOICE_CLIPS, 'object');
  const added = registerVoiceManifest({
    test_manifest_clip_a: '/audio/voice/test_manifest_clip_a.wav',
    test_manifest_clip_b: '/audio/voice/test_manifest_clip_b.mp3',
    '': '/audio/voice/ignored.wav'
  });
  assert.equal(added, 2);
  assert.equal(getVoiceClipUrl('test_manifest_clip_a'), '/audio/voice/test_manifest_clip_a.wav');
  assert.equal(getVoiceClipUrl('test_manifest_clip_b'), '/audio/voice/test_manifest_clip_b.mp3');
  assert.ok(getRegisteredVoiceClipCount() >= 2);
});
