// Replace the animation scheduler only in a disposable copy. Run the actual
// input, fixed-step, WebGL and persistence code with a controlled frame clock.
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');

function harness() {
  const check = (ok, msg) => { if (!ok) throw Error(msg); };
  function tick(seconds = 1 / 60) {
    _clock.getDelta = () => seconds;
    frame();
  }
  function key(code, key = code) {
    window.dispatchEvent(new KeyboardEvent('keydown', { code, key }));
    tick();
    window.dispatchEvent(new KeyboardEvent('keyup', { code, key }));
  }
  const steps = n => { for (let i = 0; i < n && state === 'playing'; i++) update(STEP); };
  window.checkLayout = () => {
    reset();
    nextRow = Infinity;
    lane = 1;
    px = LANE;
    camX = px * .55;
    tick();
    const canvas = renderer.domElement;
    check(canvas.width * canvas.height <= 3686400, 'GPU pixel budget');
    check(canvas.clientWidth === innerWidth && canvas.clientHeight === innerHeight, 'resize fit');
    check(Math.abs(camera.aspect - innerWidth / innerHeight) < .001, 'projection aspect');
    for (const x of [-3.9, 3.9]) {
      const rail = new THREE.Vector3(x,0,0).project(camera);
      check(Math.abs(rail.x) < 1 && Math.abs(rail.y) < 1, 'rail clipped ' + innerWidth);
    }
    check(shardBatch.count === 0, 'clear batch on restart');
    key('Escape');
    const frames = renderer.info.render.frame;
    tick();
    check(renderer.info.render.frame === frames, 'paused rendering');
    key('Escape');
  };
  window.runChecks = stage => {
    check(state === 'title', 'expected title');
    check(document.documentElement.classList.contains('oled') ===
      (DARK && stage !== 'reload'), 'OLED defaults and opt-out');
    key('Space', ' ');
    check(state === 'playing', 'start');
    if (stage === 'reload') {
      check(best >= 1234, 'saved best');
      return;
    }
    // The physical A key produces P on this simulated layout.
    key('KeyA', 'P');
    check(state === 'paused', 'layout-aware pause');
    const frozen = score;
    shake = 0.5;
    tick(1);
    check(reducedMotion.matches ? shake === 0 : shake > 0, 'motion preference');
    check(score === frozen, 'pause');
    key('Escape');
    check(state === 'playing', 'resume');
    const before = elapsed;
    tick(1);
    check(elapsed > before && elapsed - before <= 0.10001, 'slow frame clamp');
    key('ArrowLeft');
    check(lane === -1, 'lane');
    key('Space', ' ');
    check(!grounded && py > 0, 'jump');
    key('ArrowDown');
    steps(15);
    check(slideTimer > 0, 'fast drop into slide');
    for (const type of ['block', 'low', 'high']) {
      reset();
      elapsed = 240;
      place(type, 0, 8);
      if (type === 'block') key('ArrowRight');
      else key(type === 'low' ? 'ArrowUp' : 'ArrowDown');
      steps(30);
      check(state === 'playing' && speed === 46 && tier === 6, 'avoid ' + type);
    }
    for (let i = 0; i < 250; i++) {
      reset();
      elapsed = 240;
      speed = speedAt(elapsed);
      spawnPattern(50);
      const rows = new Map();
      for (const o of live) {
        if (!(o.type in HIT)) continue;
        if (!rows.has(o.d)) rows.set(o.d, []);
        rows.get(o.d).push(o);
      }
      for (const [d, row] of rows) {
        check(row.filter(o => o.type === 'block').length < 3, 'closed row');
        check((nextRow - d) / speed >= 0.6, 'reaction gap');
      }
    }
    reset();
    elapsed = 240;
    place('block', 0, 3);
    steps(15);
    check(state === 'over', 'max-speed collision');
    startRound();
    score = 1234;
    crash();
    check(state === 'over' && document.querySelector('#over.show'), 'game over');
    key('Space', ' ');
    check(state === 'playing' && score === 0, 'restart');
    tick();
    reset();
    nextRow = Infinity;
    for (let i = 0; i < 24; i++) place('shard', i % 3 - 1, 4 + i * 2, .8);
    renderer.info.autoReset = false;
    renderer.info.reset();
    tick();
    const canvas = renderer.domElement;
    check(canvas.clientWidth === innerWidth && canvas.clientHeight === innerHeight, 'canvas fit');
    check(!renderer.getContext().isContextLost(), 'WebGL context');
    check(shardBatch.count === 24, 'shards batched');
    check(renderer.info.render.calls < 65, 'draw call budget');
    return { calls: renderer.info.render.calls, width: innerWidth, height: innerHeight, geometries: renderer.info.memory.geometries };
  };
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'vibes-'));
  let browser;
  try {
    const dir = path.join(tmp, 'game');
    fs.mkdirSync(dir);
    fs.copyFileSync(process.env.THREE_JS || path.join(root, '../three.min.js'), path.join(tmp, 'three.min.js'));
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const file = path.join(dir, 'index.html');
    fs.writeFileSync(file, html.replace('renderer.setAnimationLoop(frame);', () => '(' + harness + ')();'));
    browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/chromium',
      args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
    const errors = [];
    for (const [width, height, light] of [[1260, 540, false], [420, 720, true]]) {
      const page = await browser.newPage({ deviceScaleFactor: light ? 2 : 1, viewport: { width, height } });
      await page.emulateMedia({ reducedMotion: light ? 'reduce' : 'no-preference' });
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
      const palette = light ? { mode: 'light', background: '#eff1f5', foreground: '#4c4f69', accent: '#1e66f5' } : {};
      const url = pathToFileURL(file).href + '#palette=' + encodeURIComponent(JSON.stringify(palette));
      const run = stage => page.evaluate(stage => window.runChecks(stage), stage);
      await page.goto(url);
      console.log(await run('round'));
      const sizes = light ? [[320, 800], [1366, 768]] : [[1280, 360], [540, 960], [960, 600]];
      for (const [width, height] of sizes) {
        await page.setViewportSize({width, height});
        await page.evaluate(async () => {
          await new Promise(requestAnimationFrame);
          window.checkLayout();
        });
      }
      await page.goto(url + '&oled=0');
      await page.reload();
      await run('reload');

      await page.close();
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
