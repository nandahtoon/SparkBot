import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLANET_COYOTE_SECONDS,
  PLANET_JUMP_BUFFER_SECONDS,
  computeVirtualDpadVector,
  resolvePlanetJumpAttempt,
  shouldSnapPlanetDownRamp,
  stepPlanetJumpTimers,
  stepSmoothHorizontalVelocity
} from './planetPhysics';

test('coyote time lets a player still trigger primary jump right after rolling off a ledge', () => {
  let state = stepPlanetJumpTimers(
    { grounded: true, coyoteTimer: 0, jumpBufferTimer: 0, jumpsUsed: 0 },
    true,
    0,
    0.016
  );
  assert.equal(state.coyoteTimer, PLANET_COYOTE_SECONDS);

  // Bot steps slightly off ledge for 80ms without jumping yet
  state = stepPlanetJumpTimers(state, false, -0.5, 0.08);
  assert.ok(state.coyoteTimer > 0);

  const attempt = resolvePlanetJumpAttempt(state, true, false);
  assert.equal(attempt.action, 'primary');
  assert.equal(attempt.nextState.jumpsUsed, 1);
  assert.equal(attempt.nextState.coyoteTimer, 0);

  // Midair thruster double jump remains available!
  const second = resolvePlanetJumpAttempt(attempt.nextState, true, false);
  assert.equal(second.action, 'double');
  assert.equal(second.nextState.jumpsUsed, 2);
});

test('jump buffer fires automatically if player taps jump right before touchdown', () => {
  // Midair without thrusters, player taps jump 70ms before hitting floor
  let state = { grounded: false, coyoteTimer: 0, jumpBufferTimer: 0, jumpsUsed: 1 };
  const earlyTap = resolvePlanetJumpAttempt(state, false, false);
  assert.equal(earlyTap.action, 'none');
  assert.equal(earlyTap.nextState.jumpBufferTimer, PLANET_JUMP_BUFFER_SECONDS);

  // 70ms later the bot lands on the floor
  state = stepPlanetJumpTimers(earlyTap.nextState, true, 0, 0.07);
  assert.ok(state.jumpBufferTimer > 0);
  const landedTrigger = resolvePlanetJumpAttempt(state, false, true);
  assert.equal(landedTrigger.action, 'primary');
  assert.equal(landedTrigger.nextState.jumpBufferTimer, 0);
});

test('ramp snap tolerance holds downward slopes up to 0.42m without lifting', () => {
  assert.equal(shouldSnapPlanetDownRamp(true, 0.36, 0), true);
  assert.equal(shouldSnapPlanetDownRamp(true, 0.55, 0), false);
  assert.equal(shouldSnapPlanetDownRamp(false, 0.2, 0), false);
  assert.equal(shouldSnapPlanetDownRamp(true, 0.2, 4.0), false);
});

test('virtual D-pad vector yields zero inside deadzone and smooth diagonal axes outside', () => {
  assert.deepEqual(computeVirtualDpadVector(3, -4, 60, 8), { forward: 0, strafe: 0 });
  const diag = computeVirtualDpadVector(40, -40, 60, 8);
  assert.ok(diag.forward > 0.5 && diag.strafe > 0.5);
  assert.ok(Math.hypot(diag.forward, diag.strafe) <= 1.0001);
});

test('horizontal velocity smooths acceleration and decays cleanly to zero at rest', () => {
  const accel = stepSmoothHorizontalVelocity(0, 0, 9, 0, 0.05);
  assert.ok(accel.vx > 4 && accel.vx < 9);
  const stopped = stepSmoothHorizontalVelocity(0.02, -0.02, 0, 0, 0.1);
  assert.deepEqual(stopped, { vx: 0, vz: 0 });
});
