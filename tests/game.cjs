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
  function resume() {
    const time = elapsed;
    key('Escape');
    check(state === 'countdown' && $('count').textContent === '3', 'start countdown');
    for (const label of ['2','1','GO!']) {
      tick(1);
      check($('count').textContent === label && elapsed === time,'countdown freeze '+label);
    }
    check(state === 'playing','resume');
  }
  const steps = n => { for (let i = 0; i < n && state === 'playing'; i++) update(STEP); };
  function checkControls() {
    for (const hz of [30,60,90,120,144,165,240]) {
      startRound();
      _accumulator = 0;
      nextRow = Infinity;
      for (const code of ['ArrowRight','Space'])
        window.dispatchEvent(new KeyboardEvent('keydown',{code,key:code}));
      tick(1/hz);
      for (const code of ['ArrowRight','Space'])
        window.dispatchEvent(new KeyboardEvent('keyup',{code,key:code}));
      check(player.position.x > 0 && py > 0,'first rendered input frame at '+hz+' Hz');
      for (let i=1; i<hz; i++) simulate(1/hz);
      check(Math.abs(elapsed-1) <= STEP+.00001,'fixed step drift at '+hz+' Hz');
    }
    startRound();
    nextRow = Infinity;
    lane = -1;
    px = -LANE;
    _accumulator = 0;
    press('ArrowRight');
    press('ArrowRight');
    simulate(1/60);
    check(lane === 1,'rapid lane presses collapsed');
    grounded = false;
    py = .25;
    vy = -6;
    press('Space');
    simulate(.08);
    check(vy > 0 && !grounded,'early jump lost');
    press('ArrowUp');
    simulate(.1);
    simulate(.1);
    check(!jumpBuffer,'early jump expired');
    _pressed.clear();
    key('Escape');
    key('Escape');
    tick(2.91);
    key('ArrowLeft');
    tick(.1);
    tick();
    check(state === 'playing' && lane === 0,'missed launch input');
    const runs = stats.runs;
    key('KeyR','r');
    check(restartWindow && elapsed > 0,'first R restarted');
    window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyR',key:'r',repeat:true}));
    tick();
    check(stats.runs === runs,'held R restarted');
    key('KeyR','r');
    check(elapsed === 0 && stats.runs === runs+1,'second R restart');
    key('Escape');
    key('KeyR','r');
    tick(2.1);
    key('KeyR','r');
    check(state === 'paused' && restartWindow,'restart timeout');
    key('KeyR','r');
    check(state === 'playing','paused restart');
    key('F3');
    check(!$('fps').hidden,'FPS toggle');
    key('F3');
    key('KeyC','c');
    check(state === 'settings' && $('stats').childElementCount === 4,'settings');
    key('Enter');
    check(prefs.music,'music preference');
    key('KeyM','m');
    key('Enter');
    key('Enter');
    check(_muted && prefs.music,'changing music undid master mute');
    key('KeyM','m');
    key('Enter');
    key('ArrowUp');
    key('ArrowRight');
    check(prefs.quality === 'Medium','manual graphics');
    key('ArrowLeft');
    if (DARK) {
      key('ArrowUp');
      key('Enter');
      check(!OLED,'OLED toggle');
      key('Enter');
    }
    key('Escape');
    check(state === 'paused','settings return');
    resume();
    const pad = {mapping:'standard',index:0,buttons:Array.from({length:16},()=>({pressed:false})),axes:[0,0]};
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});
    pad.axes[0] = -1;
    tick();
    tick();
    check(lane === -1,'controller edge');
    pad.buttons[9].pressed = true;
    tick();
    check(state === 'paused','controller pause');
    pad.buttons[9].pressed = false;
    pad.buttons[3].pressed = true;
    tick();
    check(state === 'settings','controller settings');
    pad.buttons[1].pressed = true;
    tick();
    check(state === 'paused','controller back');
    delete navigator.getGamepads;
    tick();
    resume();
    const touchEvent = (type,x) => renderer.domElement.dispatchEvent(new PointerEvent(type,
      {isPrimary:true,pointerId:3,pointerType:'touch',clientX:x,clientY:80,bubbles:true}));
    touchEvent('pointerdown',100);
    touchEvent('pointermove',155);
    tick();
    check(lane === 0,'swipe before release');
    touchEvent('pointerup',210);
    tick();
    check(lane === 0,'duplicate touch');
    power.magnet = 2.01;
    tick();
    check($('p-magnet').classList.contains('ending'),'expiry warning');
    bestDistance = dist + 10;
    tick();
    check(recordLine.visible && recordLine.position.z < 0,'record marker');
    crash(place('low',0,dist));
    tick();
    check(hitOutline.visible && $('impact').textContent.includes('jump'),'collision tip');
    key('KeyR','r');
    key('KeyR','r');
    check(state === 'playing' && !hitOutline.visible,'game over restart');
  }
  // Measure actual transformed vertices, including the shield rim and visor.
  function checkClearance() {
    reset();
    nextRow = Infinity;
    tier = heat = 6;
    power.magnet = 9;
    const pickup = place('shield', 1, 40, .95);
    const shard = place('shard', -1, 42, .4);
    const bounds = new THREE.Box3();
    const objects = [player, shieldMesh, magnetRing, shell, ...satellites, pickup.mesh];
    for (let i = 0; i < 180; i++) {
      power.shield = i % 2 === 0;
      lane = (i % 3) - 1;
      px = -lane*LANE;
      grounded = i < 120;
      slideTimer = i < 60 ? .5 : 0;
      squash = i % 7 === 0 ? .35 : 0;
      vy = JUMP_V * (1 - 2*(i-120)/59);
      py = grounded ? 0 : (JUMP_V**2-vy**2)/(2*GRAVITY);
      draw(1/30);
      check(shieldMesh.visible === power.shield, 'shield visibility');
      for (const obj of objects) {
        if (!obj.visible) continue;
        bounds.setFromObject(obj,true);
        const floor = obj === pickup.mesh ? 0 : py;
        check(bounds.min.y > floor + .02, 'road clipping on ' + obj.type + ' frame ' + i);
        if (slideTimer && obj !== pickup.mesh)
          check(bounds.max.y < HIT.high[2], 'slide bar clipping on ' + obj.type);
      }
      check(shard.mesh.position.y - .38 > .02, 'low shard clipping');
    }
    reset();
  }
  window.checkAudio = async () => {
    clearNotes();
    const liveAudio = _audio;
    // Render real Web Audio graphs without speakers. The offline clock stays
    // suspended while we schedule events, so model the device state separately.
    async function render(play,interrupt) {
      const ctx = new OfflineAudioContext(1,24000,48000);
      let ready = false;
      Object.defineProperty(ctx,'state',{get:()=> ready ? 'running' : 'suspended'});
      _audio = ctx;
      play();
      ready = true;
      flushAudio();
      const pause = interrupt && ctx.suspend(.04);
      const result = ctx.startRendering();
      if (pause) {
        await pause;
        interrupt();
        await ctx.resume();
      }
      const samples = (await result).getChannelData(0);
      clearNotes();
      return (from,to) => samples.subarray(from*48000,to*48000)
        .reduce((peak,v)=>Math.max(peak,Math.abs(v)),0);
    }
    const pickup = () => grabPower('magnet',0,.8);
    const chime = await render(pickup);
    for (const t of [0,.055,.11,.165])
      check(chime(t,t+.015) > .01,'missing pickup tone '+t);
    const muted = await render(pickup,()=>{ toggleMute(); toggleMute(); });
    check(muted(0,.03) > .01 && muted(.055,.49) < .00001,'muted notes leaked');
    const paused = await render(()=>{sound();noise();},()=>show('paused'));
    check(paused(.06,.49) < .00001,'paused sources leaked');
    const impact = await render(()=>{startRound(); crash();});
    check(impact(.01,.04) > .01,'missing crash');
    const restart = await render(()=>{startRound(); crash();},startRound);
    check(restart(.19,.49) < .00001,'crash tail after restart');
    prefs.effects = false;
    const silent = await render(()=>{pickup();noise();cue(0);});
    check(silent(0,.49) === 0,'effects disabled');
    prefs.effects = true;
    _audio = liveAudio;
  };
  window.checkSeed = () => {
    check(FIXED_SEED && best === null && !_muted, 'invalid save ignored');
    const savedBefore = JSON.stringify(localStorage);
    function course() {
      startRound();
      for (let i = 0; i < 12; i++) spawnPattern(nextRow);
      return JSON.stringify(live.map(o => [o.type,o.d,o.x,o.y]));
    }
    const first = course();
    score = 9000;
    crash();
    check(first === course(), 'seed replay on restart');
    check(JSON.stringify(localStorage) === savedBefore, 'seeded run changed save');
  };
  window.checkLayout = () => {
    reset();
    nextRow = Infinity;
    lane = 1;
    px = LANE;
    camX = px * .55;
    score = 12345678;
    dist = 1234567;
    $('best').textContent = formatScore(score);
    $('shards').textContent = '12345 shards';
    power = { shield:true, magnet:5, double:5 };
    tick();
    const canvas = renderer.domElement;
    check(canvas.width * canvas.height <= 3686400, 'GPU pixel budget');
    check(canvas.clientWidth === innerWidth && canvas.clientHeight === innerHeight, 'resize fit');
    check(Math.abs(camera.aspect - innerWidth / innerHeight) < .001, 'projection aspect');
    for (const x of [-3.9, 3.9]) {
      const rail = new THREE.Vector3(x,0,0).project(camera);
      check(Math.abs(rail.x) < 1 && Math.abs(rail.y) < 1, 'rail clipped ' + innerWidth);
    }
    const rect = el => el.getBoundingClientRect();
    const inside = el => {
      const r = rect(el);
      check(r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight,
        el.id + ' clipped at ' + innerWidth);
    };
    const fields = [...$('hud').children].filter(el => el.offsetWidth).map(rect).sort((a,b) => a.left-b.left);
    for (let i = 1; i < fields.length; i++)
      check(fields[i-1].right <= fields[i].left, 'HUD overlap at ' + innerWidth);
    for (const el of [...$('hud').children,...$('powers').children]) inside(el);
    const chips = [...$('powers').children].map(rect);
    check(chips.every(r => r.height === chips[0].height && r.top === chips[0].top), 'power chip alignment');
    check(shardBatch.count === 0, 'clear batch on restart');
    key('Escape');
    const frames = renderer.info.render.frame;
    tick();
    check(renderer.info.render.frame === frames, 'paused rendering');
    inside($('paused').firstElementChild);
    show('over');
    inside($('over').firstElementChild);
    show('title');
    // Read the settled layout even when Chromium has started the menu transition.
    for (const animation of $('title').getAnimations({subtree:true})) {
      if (animation instanceof CSSTransition) animation.finish();
    }
    const titleText = document.createRange();
    titleText.selectNodeContents($('title').querySelector('h1'));
    const heading = rect(titleText), footer = rect($('title').querySelector('footer'));
    check(heading.left >= 0 && heading.right <= innerWidth && heading.bottom < footer.top &&
      footer.bottom <= innerHeight, 'title overlap at ' + innerWidth);
    show('paused');
    key('Slash','?');
    inside($('help').firstElementChild);
    key('ShiftLeft','Shift');
    check(state === 'help', 'modifier closed help');
    key('Slash','?');
    check(state === 'paused', 'return to pause');
    resume();
  };
  window.runChecks = stage => {
    check(state === 'title', 'expected title');
    check(document.documentElement.classList.contains('oled') ===
      (DARK && stage !== 'reload'), 'OLED defaults and opt-out');
    key('Space', ' ');
    check(state === 'playing', 'start');
    if (stage === 'reload') {
      check(best >= 1234, 'saved best');
      check(stats.runs > 0 && stats.distance > 0 && stats.longest > 0,'stats persistence');
      return;
    }
    window.dispatchEvent(new KeyboardEvent('keydown', { code:'ArrowRight', key:'ArrowRight' }));
    window.dispatchEvent(new Event('blur'));
    tick();
    check(state === 'paused' && elapsed === 0, 'focus loss pauses before simulation');
    resume();
    tick();
    check(lane === 0, 'stale movement after blur');
    key('Slash','?');
    check(state === 'help', 'help during run');
    key('Space',' ');
    check(state === 'paused', 'help closed without restarting');
    resume();
    reset();
    nextRow = Infinity;
    place('shield',0,.1,.95);
    place('block',0,.2);
    steps(2);
    check(!power.shield && invuln > 0 && state === 'playing', 'shield consumed');
    place('magnet',0,dist,.95);
    place('double',0,dist,.95);
    place('shard',-1,dist+5,.8);
    steps(50);
    check(shards === 1 && score > 60 && score < 65, 'magnet and double collection');
    camX = 1;
    const previousNotes = [...notes];
    startRound();
    check(!camX && waveT === 1 && previousNotes.every(note => !notes.has(note)) && !power.magnet && !power.double &&
      !$('banner').classList.contains('flash') && !$('score').getAnimations().length, 'round cleanup');
    checkClearance();
    checkControls();
    // The physical A key produces P on this simulated layout.
    key('KeyA', 'P');
    check(state === 'paused', 'layout-aware pause');
    const frozen = score;
    tick(1);
    check(score === frozen, 'pause');
    resume();
    check(state === 'playing', 'resume');
    impulse(.25,.2);
    tick();
    check(reducedMotion.matches ? camera.position.x === camX : camera.position.x !== camX,
      'camera kick respects motion preference');
    const before = elapsed;
    tick(1);
    check(elapsed > before && elapsed - before <= 0.10001, 'slow frame clamp');
    key('ArrowLeft');
    check(lane === -1, 'lane');
    for (const code of ['ArrowLeft','ArrowRight'])
      window.dispatchEvent(new KeyboardEvent('keydown', {code,key:code}));
    tick();
    for (const code of ['ArrowLeft','ArrowRight'])
      window.dispatchEvent(new KeyboardEvent('keyup', {code,key:code}));
    check(lane === -1, 'opposing keys moved player off outer lane');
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
    score = best + .75;
    crash();
    check(!$('over-best').textContent, 'fractional tie marked as record');
    renderer.domElement.dispatchEvent(new PointerEvent('pointerdown', {button:0}));
    tick();
    check(state === 'playing', 'pointer restart');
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
      const sizes = light ? [[320, 800], [1366, 768]] : [[1280, 360], [540, 960], [960, 600], [1024, 1024], [1920, 540], [568, 280]];
      for (const [width, height] of sizes) {
        await page.setViewportSize({width, height});
        await page.evaluate(async () => {
          await new Promise(requestAnimationFrame);
          window.checkLayout();
        });
      }
      await page.evaluate(() => window.checkAudio());
      await page.goto(url + '&oled=0');
      await page.reload();
      await run('reload');

      if (light) {
        await page.evaluate(() => {
          localStorage.setItem('omarchy-game:hyperlane:best', '{}');
          localStorage.setItem('omarchy-game:hyperlane:muted', '"false"');
        });
        await page.goto(pathToFileURL(file).href + '#seed=42&palette=null');
        await page.reload();
        await page.evaluate(() => window.checkSeed());
      }
      await page.close();
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
