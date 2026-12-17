export const PLANET_COYOTE_SECONDS = 0.14;
export const PLANET_JUMP_BUFFER_SECONDS = 0.14;
export const PLANET_RAMP_SNAP_TOLERANCE = 0.42;

export interface PlanetJumpState {
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  jumpsUsed: number;
}

export type PlanetJumpAction = 'primary' | 'double' | 'none';

/**
 * Advances coyote-time and buffered jump countdowns each frame.
 */
export function stepPlanetJumpTimers(
  state: PlanetJumpState,
  groundedNow: boolean,
  vy: number,
  dt: number
): PlanetJumpState {
  const safeDt = Math.max(0, dt);
  const trulyGrounded = groundedNow && vy <= 0.05;
  return {
    grounded: trulyGrounded,
    coyoteTimer: trulyGrounded
      ? PLANET_COYOTE_SECONDS
      : Math.max(0, state.coyoteTimer - safeDt),
    jumpBufferTimer: Math.max(0, state.jumpBufferTimer - safeDt),
    jumpsUsed: trulyGrounded ? 0 : state.jumpsUsed
  };
}

/**
 * Resolves a jump press or buffered landing jump with coyote-time and double-jump support.
 */
export function resolvePlanetJumpAttempt(
  state: PlanetJumpState,
  hasThrusters: boolean,
  fromBuffer = false
): { action: PlanetJumpAction; nextState: PlanetJumpState } {
  const canPrimary = (state.grounded || state.coyoteTimer > 0) && state.jumpsUsed === 0;
  if (canPrimary) {
    return {
      action: 'primary',
      nextState: {
        grounded: false,
        coyoteTimer: 0,
        jumpBufferTimer: 0,
        jumpsUsed: 1
      }
    };
  }

  if (!fromBuffer && hasThrusters && state.jumpsUsed < 2) {
    return {
      action: 'double',
      nextState: {
        grounded: false,
        coyoteTimer: 0,
        jumpBufferTimer: 0,
        jumpsUsed: 2
      }
    };
  }

  if (!fromBuffer) {
    return {
      action: 'none',
      nextState: {
        ...state,
        jumpBufferTimer: PLANET_JUMP_BUFFER_SECONDS
      }
    };
  }

  return { action: 'none', nextState: state };
}

/**
 * Returns true when the robot should stay magnetically glued to a downward ramp/bridge slope.
 */
export function shouldSnapPlanetDownRamp(
  wasGrounded: boolean,
  groundDrop: number,
  vy: number
): boolean {
  return (
    wasGrounded &&
    vy <= 0.05 &&
    groundDrop >= -0.02 &&
    groundDrop <= PLANET_RAMP_SNAP_TOLERANCE
  );
}

/**
 * Converts a touch/pointer offset from the D-pad center into clamped circular (forward, strafe) inputs.
 */
export function computeVirtualDpadVector(
  dxPx: number,
  dyPx: number,
  maxRadiusPx: number,
  deadzonePx = 8
): { forward: number; strafe: number } {
  if (!Number.isFinite(dxPx) || !Number.isFinite(dyPx) || maxRadiusPx <= deadzonePx) {
    return { forward: 0, strafe: 0 };
  }
  const dist = Math.hypot(dxPx, dyPx);
  if (dist <= deadzonePx) {
    return { forward: 0, strafe: 0 };
  }
  const gain = Math.min(1, (dist - deadzonePx) / Math.max(1, maxRadiusPx - deadzonePx));
  // Preserve responsive partial throttle while allowing smooth diagonals
  const shaped = 0.25 + 0.75 * gain;
  const nx = (dxPx / dist) * shaped;
  const ny = (-dyPx / dist) * shaped;
  return {
    forward: Math.max(-1, Math.min(1, ny)),
    strafe: Math.max(-1, Math.min(1, nx))
  };
}

/**
 * Smooth exponential damping for ground velocity so movement starts crisply and coasts without harsh snapping.
 */
export function stepSmoothHorizontalVelocity(
  curVx: number,
  curVz: number,
  goalVx: number,
  goalVz: number,
  dt: number
): { vx: number; vz: number } {
  const safeDt = Math.max(0, dt);
  const moving = Math.hypot(goalVx, goalVz) > 0.05;
  const rate = moving ? 18 : 22;
  const alpha = 1 - Math.exp(-rate * safeDt);
  let vx = curVx + (goalVx - curVx) * alpha;
  let vz = curVz + (goalVz - curVz) * alpha;
  if (!moving && Math.hypot(vx, vz) < 0.04) {
    vx = 0;
    vz = 0;
  }
  return { vx, vz };
}
