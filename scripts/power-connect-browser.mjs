import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createConnectPuzzle, rotateConnectTile, getTileConnections, computeConnectReward } from '../src/game/arcadeGames.ts';

// Generate only button presses from the deterministic game rules. Never inject
// puzzle state, force a win, call award callbacks, or alter stored profiles.
export function planBoard(index) {
  let state = createConnectPuzzle(index);
  const target = createConnectPuzzle(index, true);
  assert.equal(state.solved, false, 'Expected a scrambled board');
  assert.equal(target.solved, true, 'Preset solution is invalid');
  const steps = [];
  for (const row of target.grid) {
    for (const tile of row) {
      if (tile.locked) continue;
      let turns = 0;
      while (!state.solved && getTileConnections(state.grid[tile.r][tile.c]) !== getTileConnections(tile)) {
        assert(++turns <= 3, 'Cannot reach a preset pipe orientation');
        state = rotateConnectTile(state, tile.r, tile.c);
        steps.push({ r: tile.r, c: tile.c, state });
      }
      if (state.solved) return steps;
    }
  }
  assert.fail('Generated moves did not solve the board');
}
const boardSignature = state => state.grid.flat().map(tile => ({
  cell: `${tile.r}-${tile.c}`,
  powered: String(tile.powered),
  mask: getTileConnections(tile)
}));

export async function runPowerConnectRoundReview(browser, base, outputDir) {
  const dir = `${outputDir}/power-connect`;
  await mkdir(dir, { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 960, height: 540 }, deviceScaleFactor: 1, hasTouch: true
  });
  const page = await context.newPage();
  const results = [], errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const modal = page.getByTestId('game-room-modal');
  const grid = page.getByTestId('power-connect-grid');
  const summary = page.getByTestId('game-room-summary');
  const button = name => page.getByRole('button', { name, exact: true });
  const more = page.locator('summary[aria-label="More activities"]');
  const arcadeEntry = button('Open Mini-Games Arcade');
  const plans = [0, 1, 2].map(planBoard);
  const reward = computeConnectReward(3, plans.reduce((n, steps) => n + steps.length, 0));
  const pass = (check, details = {}) => results.push({ check, status: 'PASS', ...details });
  const view = async expected => assert.equal(await modal.getAttribute('data-gameroom-view'), expected);
  const balance = async () => {
    const label = await modal.locator('header span[aria-label$=" Bolts"]').getAttribute('aria-label');
    assert.match(label ?? '', /^\d+ Bolts$/);
    return Number(label.split(' ')[0]);
  };
  const assertBoard = async state => {
    const actual = await grid.locator('[data-connect-cell]').evaluateAll(cells => cells.map(cell => {
      let mask = 0;
      for (const line of cell.querySelectorAll('svg line')) {
        const x = Number(line.getAttribute('x2')), y = Number(line.getAttribute('y2'));
        if (x === 32 && y === 4) mask |= 1;
        if (x === 60 && y === 32) mask |= 2;
        if (x === 32 && y === 60) mask |= 4;
        if (x === 4 && y === 32) mask |= 8;
      }
      return { cell: cell.getAttribute('data-connect-cell'), powered: cell.getAttribute('data-powered'), mask };
    }));
    assert.deepEqual(actual, boardSignature(state));
  };
  // Freeze only browser time, not React/application state. This makes the
  // 720 ms boundary deterministic even on a heavily loaded shared CI runner.
  // Forced taps are still actual browser input; visibility is checked first.
  const tap = async locator => {
    await locator.waitFor({ state: 'visible', timeout: 10000 });
    await locator.tap({ force: true, timeout: 10000 });
    await page.clock.runFor(16);
  };
  // The title puts Games inside a native <details> menu, closed by default.
  // Navigate like a player and reopen it after every modal exit/reload.
  const open = async (activate = tap) => {
    await more.waitFor({ state: 'visible', timeout: 90000 });
    if (!await arcadeEntry.isVisible()) await activate(more);
    await arcadeEntry.waitFor({ state: 'visible', timeout: 10000 });
    await activate(arcadeEntry);
    await modal.waitFor();
    await view('hub');
  };
  const start = async () => {
    await tap(button('Play Power Connect'));
    await grid.waitFor();
    await view('playing');
    await assertBoard(createConnectPuzzle(0));
  };
  const solve = async (index, keyboardFirst = false) => {
    await assertBoard(createConnectPuzzle(index));
    for (let i = 0; i < plans[index].length; i++) {
      const step = plans[index][i];
      const tile = grid.locator(`[data-connect-cell="${step.r}-${step.c}"]`);
      assert.equal(await tile.isEnabled(), true, 'A required pipe is disabled before solution');
      if (keyboardFirst && i === 0) {
        await tile.press('Enter', { timeout: 10000 });
        await page.clock.runFor(16);
      } else await tap(tile);
      await assertBoard(step.state);
    }
    assert.equal(await grid.locator('button:enabled').count(), 0, 'Celebrating board still accepts pipe presses');
    assert.equal(await summary.count(), 0, 'Celebration skipped its delay');
  };
  const advance = async nextIndex => {
    await page.clock.runFor(800);
    await view('playing');
    await assertBoard(createConnectPuzzle(nextIndex));
  };
  const waitAbandoned = async initialBalance => {
    await page.clock.runFor(1000);
    assert.equal(await balance(), initialBalance, 'Abandoned round granted bolts');
    assert.equal(await summary.count(), 0, 'Abandoned round displayed summary');
  };
  const reachFinal = async () => {
    await solve(0);
    await advance(1);
    await solve(1);
    await advance(2);
    await solve(2);
  };
  try {
    await page.clock.install();
    await page.goto(base);
    await more.waitFor({ state: 'visible', timeout: 90000 });
    await page.waitForFunction(() => !document.getElementById('app-splash') || document.getElementById('app-splash').classList.contains('is-hidden'), {}, { timeout: 90000 });
    // Let the title settle with the normal clock, then pause it before testing
    // the round. Initial navigation and rendering are real application paths.
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 1000));
    await open();
    const initialBalance = await balance();
    await start();

    await solve(0, true);
    await tap(button('Restart Mini-Game'));
    await waitAbandoned(initialBalance);
    await view('playing');
    await assertBoard(createConnectPuzzle(0));
    pass('Board 1 restart cancels stale advance; keyboard tile input');

    await solve(0);
    await advance(1);
    await solve(1);
    await tap(button('Back to Game Room'));
    await waitAbandoned(initialBalance);
    await view('hub');
    await start();
    pass('Board 2 Games cancels stale advance');

    await reachFinal();
    await tap(button('Restart Mini-Game'));
    await waitAbandoned(initialBalance);
    await view('playing');
    await assertBoard(createConnectPuzzle(0));
    pass('Final-board restart cancels stale reward and summary');

    await reachFinal();
    await tap(button('Back to Game Room'));
    await waitAbandoned(initialBalance);
    await view('hub');
    await start();
    pass('Final-board Games cancels stale reward and summary');

    await reachFinal();
    await tap(button('Close Game Room'));
    await modal.waitFor({ state: 'hidden' });
    await page.clock.runFor(1000);
    await open();
    await waitAbandoned(initialBalance);
    await view('hub');
    await start();
    pass('Final-board Close cancels stale reward across reopen');

    await reachFinal();
    await page.clock.runFor(800);
    await summary.waitFor();
    await view('round_summary');
    assert.equal(await balance(), initialBalance + reward, 'Completed round reward must be granted once');
    await page.clock.runFor(1000);
    assert.equal(await balance(), initialBalance + reward, 'Completed round granted a duplicate reward');
    await page.screenshot({ path: `${dir}/normal-summary.png` });
    pass('Normal completion grants one canonical reward', { reward });

    await tap(button('Play Again'));
    await view('playing');
    await assertBoard(createConnectPuzzle(0));
    await waitAbandoned(initialBalance + reward);
    pass('Replay starts fresh and preserves earned bolts');

    await tap(button('Close Game Room'));
    await modal.waitFor({ state: 'hidden' });
    // Resume timers before navigation to avoid blocking app boot.
    await page.clock.resume();
    await page.reload();
    await more.waitFor({ state: 'visible', timeout: 90000 });
    await page.waitForFunction(() => !document.getElementById('app-splash') || document.getElementById('app-splash').classList.contains('is-hidden'), {}, { timeout: 90000 });
    await open(locator => locator.tap({ timeout: 10000 }));
    assert.equal(await balance(), initialBalance + reward, 'Reward balance was not persisted');
    assert.deepEqual(errors, [], 'Unexpected browser errors');
    pass('Reload preserves exact reward balance; no page errors');
  } catch (error) {
    results.push({ check: 'Power Connect browser regression', status: 'FAIL', error: String(error), errors });
    await page.screenshot({ path: `${dir}/failure.png` }).catch(() => {});
    throw error;
  } finally {
    await writeFile(`${dir}/results.json`, JSON.stringify(results, null, 2));
    await context.close();
    console.log(JSON.stringify(results, null, 2));
  }
}
