import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoundTransition } from './roundTransition.ts';

test('Power Connect advances only once after its celebration delay', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const transition = createRoundTransition(720);
  let advances = 0;
  assert.equal(transition.schedule(() => advances++), true);
  assert.equal(transition.schedule(() => advances++), false);
  assert.equal(transition.isPending(), true);
  t.mock.timers.tick(719);
  assert.equal(advances, 0);
  t.mock.timers.tick(1);
  assert.equal(advances, 1);
  assert.equal(transition.isPending(), false);
  t.mock.timers.tick(720);
  assert.equal(advances, 1);
});

test('restarting during a board celebration cancels the abandoned board', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const abandonedRound = createRoundTransition(720);
  let board = 1;
  abandonedRound.schedule(() => board++);
  t.mock.timers.tick(400);
  abandonedRound.cancel();
  abandonedRound.cancel();
  t.mock.timers.tick(1000);
  assert.equal(board, 1);
  assert.equal(abandonedRound.isPending(), false);
});

test('leaving the final celebration cannot grant a stale reward', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const transition = createRoundTransition(720);
  let awards = 0;
  transition.schedule(() => awards++);
  t.mock.timers.tick(719);
  transition.cancel();
  t.mock.timers.tick(1000);
  assert.equal(awards, 0);
});

test('a new round can finish after the old round is canceled', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const firstRound = createRoundTransition(720);
  let firstRewards = 0;
  let newRewards = 0;
  firstRound.schedule(() => firstRewards++);
  t.mock.timers.tick(400);
  firstRound.cancel();
  const newRound = createRoundTransition(720);
  newRound.schedule(() => newRewards++);
  t.mock.timers.tick(320);
  assert.equal(firstRewards, 0);
  assert.equal(newRewards, 0);
  t.mock.timers.tick(400);
  assert.equal(newRewards, 1);
  assert.equal(firstRewards, 0);
});

test('the same round can schedule the next board after the prior one advances', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const transition = createRoundTransition(720);
  let advances = 0;
  transition.schedule(() => advances++);
  t.mock.timers.tick(720);
  assert.equal(transition.schedule(() => advances++), true);
  t.mock.timers.tick(720);
  assert.equal(advances, 2);
});
