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
  // Input and layout ticks run the complete simulation, HUD and scene update.
  // Only submit a frame to SwiftShader when the check needs WebGL. Explicit
  // renderScene calls (including pixel readbacks) always use the real renderer.
  const updateCamera = () => camera.updateMatrixWorld();
  function renderTick(seconds = 1 / 60) {
    _clock.getDelta = () => seconds;
    frame();
  }
  function tick(seconds) {
    const submit = renderScene;
    renderScene = updateCamera;
    try { renderTick(seconds); } finally { renderScene = submit; }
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
  function checkRares() {
    startRound();
    nextRow = Infinity;
    const original = random;
    random = () => .02;
    const unlock = STAGE_START[2];
    check(choosePower(0,unlock-1,0) === 'shield' && choosePower(0,unlock,0) === 'rail' &&
      choosePower(0,unlock+89,0) === 'shield','rare unlock and shared cooldown');
    tunnel = {entry:50,exit:250};
    check(choosePower(100,unlock+91,100) === 'overdrive','no rail ride inside a tunnel');
    random = original;
    tunnel = null;
    power.shield = true;
    const bolt = place('overdrive',0,dist,.95);
    steps(1);
    for (const type of ['block','high','low']) place(type,0,dist);
    steps(1);
    draw(1/60);
    check(!bolt.mesh.visible && power.shield && !live.length &&
      Math.abs(score-dist-300)<.001,'overdrive destroys each machine once and saves shield');
    check(speed === speedAt(elapsed)*1.5 && player.geometry === geo.warrior &&
      arcs.visible !== reducedMotion.matches && !$('p-overdrive').hidden,'overdrive gear and speed');
    steps(659);
    check(speed > speedAt(elapsed) && speed < speedAt(elapsed)*1.5,'overdrive deceleration');
    steps(61);
    draw(1/60);
    check(!power.overdrive && invuln > 0 && speed === speedAt(elapsed) &&
      player.geometry === geo.runner && $('p-overdrive').hidden,'overdrive exit');
    for (const stage of [2,5,9]) {
      startRound();
      tier = stage;
      elapsed = STAGE_START[tier]+16;
      lane = 1;
      px = LANE;
      nextPowerD = Infinity;
      power.shield = true;
      place('rail',1,dist,.95);
      steps(1);
      check(railPickup && power.rail === 8 && !planTunnel(),'rail reservation');
      for (let i=0;i<960;i++) {
        if (i === 132) {
          draw(1/60);
          renderScene();
          check(express.visible && gems.count === 20 && px === RAIL_X &&
            player.position.y > ROOF && !$('p-rail').hidden,'express roof and gem trail');
          press('ArrowRight');
        }
        if (i === 170) {
          draw(1/60);
          check(!$('jump-cue').hidden,'jump timing hint');
        }
        if ([192,366,540,714].includes(i)) press('Space');
        steps(1);
      }
      draw(1/60);
      check(state === 'playing' && power.shield && !power.rail && !railPickup &&
        express.visible && !gems.visible && !lane && !px && grounded,'safe rail return');
      check(shards === 20 && Math.abs(score-dist-1500)<.001,'all four jump arcs collectible');
      steps(115);
      check(power.shield && state === 'playing','clear landing zone');
    }
    startRound();
    nextRow = Infinity;
    place('rail',1,dist,.95);
    steps(16);
    check(!railPickup && !power.rail,'missed rail pickup');
    place('rail',0,dist,.95);
    steps(30);
    startRound();
    draw(0);
    check(!railPickup && !power.rail && !express.visible && !gems.visible &&
      !live.length && $('p-rail').hidden,'reset mid-transfer');
  }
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
    check($('retry-key').textContent === 'A' && $('stats-key').textContent === 'Y','controller retry hints');
    check($('help').textContent.includes('D-pad') && !$('help').textContent.includes('A D'),'controller controls');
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
    check(!$('retry-key').textContent && !$('stats-key').textContent,'keyboard hints on touch');
    check($('help').textContent.includes('Swipe ↑') && !$('help').textContent.includes('D-pad'),'touch controls');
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
    check(wreck.group.visible && !$('over').querySelector('header').textContent.includes('Roller'),
      'unexpected collision tip or missing wreck');
    check(player.visible === !reducedMotion.matches && wreck.face.visible === reducedMotion.matches,
      'impact hold or reduced-motion still');
    key('KeyR','r');
    key('KeyR','r');
    check(state === 'playing' && !wreck.group.visible,'game over restart');
  }

  function checkWipeout() {
    const frozen = [score,dist,elapsed,visualTime,random.snapshot(),stats.runs];
    const still = reducedMotion.matches;
    const shot = wreck.shot;
    check(crashShots.includes(shot),'missing crash camera');
    renderTick(.02);
    check($('over').classList.contains('reveal') === !still,'wipeout motion preference');
    check($('over-score').textContent === formatScore(score) && $('over-record').textContent === formatScore(best) &&
      $('over-distance').textContent === formatScore(dist)+' m' && $('over-stage').textContent === String(tier+1) &&
      $('over-shards').textContent === String(shards),'wipeout stats');
    check(wreck.time === (still ? FREEZE : .02),'impact timing');
    tick(.1);
    check(!player.visible && wreck.face.visible && !jets.visible && !particles.visible,'cube breakup');
    check(wreck.ring.visible === !still && !wave.visible,'impact shockwave');
    check(wreck.parts.every(({mesh}) => mesh.visible && mesh.instanceMatrix.array.every(Number.isFinite)),
      'invalid debris transform');
    const t = wreck.time;
    key('KeyC','c');
    tick(.1);
    check(state === 'settings' && wreck.time === t,'impact advanced behind settings');
    key('Escape');
    check(state === 'over' && !$('over').classList.contains('reveal'),'replayed wipeout from settings');
    for (let i=0;i<16;i++) draw(.1);
    check(wreck.shot === shot && wreck.time === FREEZE && !wreck.ring.visible &&
      camera.fov === (still ? 58 : shot.fov),'final camera');
    const frame = renderer.info.render.frame;
    renderTick(.1);
    check(renderer.info.render.frame === frame,'still scene rendered again');
    check([score,dist,elapsed,visualTime,random.snapshot(),stats.runs].every((v,i) => v === frozen[i]),
      'wipeout changed the course or recorded a second run');
  }
  function checkDirector() {
    startRound();
    nextRow = Infinity;
    const aspect = camera.aspect;
    const pose = () => [...camera.position.toArray(),...camera.quaternion.toArray(),camera.fov];
    const same = (a,b) => a.every((n,i)=>Math.abs(n-b[i]) < 1e-7);
    const initial = prefs.camera;
    check(initial === 'Directed','default camera');
    openSettings();
    selection = options.findIndex(([key])=>key==='camera');
    changeOption(1);
    if (motionPreference.matches) {
      check(director.fixed && prefs.camera===initial,'system motion override');
    } else {
      check(prefs.camera==='Chase' && saved.get('camera','')==='Chase','save camera');
      changeOption(1);
      check(director.fixed && prefs.motion,'fixed camera changed world motion');
      changeOption(1);
      check(prefs.camera===initial,'cycle camera modes');
    }
    show('playing');
    launch = 1;
    const target = new THREE.Object3D();
    target.position.set(1.5,1,-6);
    const keys = [{at:1,side:1,lift:2,back:1,tilt:2,orbit:18,roll:6,fov:4,focus:.6}];
    const cue = () => director.play(keys,{start:0,subject:target,returnTime:1});
    const sample = t => { elapsed = t; draw(0); return pose(); };
    const base = sample(0);
    const streams = [random.snapshot(),effectRandom.snapshot(),shotRandom.snapshot()];
    cue();
    check(same(sample(0),base),'camera jumped at start');
    const middle = sample(1);
    check(same(middle,sample(1)),'shot fed back into chase');
    check(reducedMotion.matches ? same(middle,base) : camera.fov===62,'FOV offset or reduced motion');
    target.position.x = -2;
    check(same(sample(1),middle) === reducedMotion.matches,'moving subject');
    check(same(sample(2),base) && !director.shot,'failed to restore chase');
    cue();
    const interrupted = sample(.76);
    director.release(.5);
    check(same(interrupted,sample(.76)) && same(base,sample(1.26)),'early release snapped');
    check(streams.every((seed,i)=>seed===[random,effectRandom,shotRandom][i].snapshot()),'cue changed RNG');

    // Run the same cue on two cameras. The secondary can roll all the way
    // through inversion without editing the primary or its timeline.
    const second = new CameraDirector(camera.clone());
    const pivot = new THREE.Vector3(0,.65,0), point = new THREE.Vector3();
    for (const ratio of [.4,1,16/9,32/9]) {
      second.view.aspect = ratio;
      second.play([{at:1,roll:180,lift:3,side:2,tilt:4,orbit:22}],{start:0});
      for (let i=0;i<=20;i++) {
        second.chase(0,0,0);
        second.compose(i/20,pivot);
        const view = second.view;
        view.updateProjectionMatrix();
        view.updateMatrixWorld();
        for (const x of [-3.9,3.9]) for (const z of [0,-24]) {
          point.set(x,z ? 2.4 : 0,z).project(view);
          check(Math.abs(point.x)<1 && Math.abs(point.y)<1 && Math.abs(point.z)<1,'rail outside roll');
        }
        if (i===20) check((view.matrixWorld.elements[5]<0)===!reducedMotion.matches,'half roll');
      }
    }
    second.play([{at:1,orbit:180,focus:1}],{start:0,subject:pivot,protectRoad:false});
    second.chase(0,0,0);
    second.compose(1,pivot);
    second.view.updateProjectionMatrix();
    second.view.updateMatrixWorld();
    point.copy(pivot).project(second.view);
    check(reducedMotion.matches ? second.view.position.z>0 :
      second.view.position.z<0 && Math.hypot(point.x,point.y)<1e-6,'frontal subject tracking');
    check(!director.shot && same(base,pose()),'second view mutated the first');
    camera.aspect = aspect;
    prefs.camera = 'Chase';
    cue();
    check(same(base,sample(1)),'Chase applied scripted move');
    prefs.camera = 'Fixed';
    const fixed = sample(1);
    px = LANE; py = 2; kick = .3;
    draw(.1);
    check(same(pose(),fixed) && edgeMotion.z===0,'fixed camera followed jump or shake');
    power.rail = 5;
    draw(.1);
    check(camera.position.x===RAIL_X && camera.fov===58,'fixed camera lost train');
    prefs.camera = initial;
    startRound();
    draw(0);
    check(!director.shot && !director.x && camera.fov===58,'stale cue on restart');
    cue();
    const atImpact = sample(.9);
    crash();
    draw(0);
    check(!director.shot && (reducedMotion.matches || same(atImpact,pose())),'crash did not take over cue');
    startRound();
  }
  function checkCrashShots() {
    const course = random.snapshot(), effects = effectRandom.snapshot();
    let previous = wreck.shot;
    for (let i=0;i<32;i++) {
      const next = chooseCrashShot(previous);
      check(next !== previous && crashShots.includes(next),'invalid or repeated crash shot');
      previous = next;
    }
    check(random.snapshot() === course && effectRandom.snapshot() === effects,'shot changed another RNG');
    const aspect = camera.aspect;
    const centre = new THREE.Vector3();
    for (const shot of crashShots) for (const side of [-1,1]) for (const ratio of [.4,1,16/9,32/9]) {
      camera.aspect = ratio;
      px = side*LANE;
      director.x = px*.55;
      wreck.shot = shot;
      wreck.side = side;
      for (const time of [.16,.6,FREEZE]) {
        wreck.time = time;
        draw(0);
        camera.updateMatrixWorld();
        centre.copy(wreck.face.position).project(camera);
        check(Math.abs(centre.x)<.9 && Math.abs(centre.y)<(time===FREEZE ? .35 : .95) &&
          Math.abs(centre.z)<1,'visor out of shot');
      }
    }
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }
  function checkVisor() {
    reset();
    nextRow = Infinity;
    const u = visor.material.uniforms;
    const start = random.snapshot(), armour = u.armour.value;
    const still = reducedMotion.matches;
    check(lens.equals(restLens) && !u.split.value,'single visor at rest');
    animateVisor(.1,2,!still,still,false);
    check(!u.split.value && (still ? !lens.x : lens.x > 0),'idle sweep respects reduced motion');
    animateVisor(.1,5.4,!still,still,false);
    check(still ? !u.split.value : u.split.value > .5 && lens.w > restLens.w,'brief idle glare');
    check(random.snapshot() === start,'idle expression changed the course');
    for (const hz of [30,60,144]) {
      reset();
      lane = -1;
      for (let i=0;i<hz/6;i++) animateVisor(1/hz,0,false,still,false);
      check(!u.split.value && Math.abs(lens.x + 24*(still ? 1 : 1-Math.exp(-19/6))) < .001,
        'steering with a single visor at '+hz);
      slideTimer = .5;
      animateVisor(1/hz,0,false,still,false);
      check(still ? u.split.value === 1 : u.split.value > 0 && u.split.value < .5,'smooth split at '+hz);
      for (let i=1;i<hz/6;i++) animateVisor(1/hz,0,false,still,false);
      const split = u.split.value;
      check(split > .85 && lens.z < restLens.z && lens.w > restLens.w,'slide glare at '+hz);
      slideTimer = 0;
      animateVisor(1/hz,0,false,still,false);
      check(still ? !u.split.value : u.split.value > 0 && u.split.value < split,'smooth rejoin at '+hz);
      for (let i=1;i<hz/2;i++) animateVisor(1/hz,0,false,still,false);
      check(u.split.value < .02,'visor stayed split at '+hz);
    }
    reset();
    place('block',0,.06).x = 1.6;
    steps(1);
    draw(.1);
    check(state === 'playing' && u.split.value > .5 && lens.z < restLens.z,'close call reaction');
    invuln = 1;
    draw(.1);
    check(lens.z < 5 && u.glow.value.r > .9,'shield impact reaction');
    reset();
    place('shard',0,.1,.7);
    steps(1);
    draw(.1);
    check(!u.split.value && u.glow.value.r > .8,'single shard keeps the visor intact');
    for (let i=0;i<2;i++) place('shard',0,dist,.7);
    steps(1);
    draw(.1);
    check(u.split.value > .5 && u.glow.value.r > .8,'shard streak reaction');
    const expression = lens.clone(), split = u.split.value;
    show('paused');
    draw(.1);
    check(lens.equals(expression) && u.split.value === split,'pause moved the visor');
    show('playing');
    reset();
    check(!u.split.value && lens.equals(restLens) && !glareTime && u.armour.value === armour,'visor reset');
  }

  function checkScenery() {
    if (bloom) for (const {uniforms} of bloom.separableBlurMaterials) {
      const weights = uniforms.weights.value, pairs = uniforms.pairs.value;
      let energy = weights[0];
      for (const [i,pair] of pairs.entries()) {
        const k = 2*i+1, fraction = pair.x-k;
        check(Math.abs(pair.y*(1-fraction)-weights[k])<1e-7 &&
          Math.abs(pair.y*fraction-weights[k+1])<1e-7,'bloom tap changed the Gaussian kernel');
        energy += 2*pair.y;
      }
      check(Math.abs(energy-1)<1e-7,'bloom brightness changed');
    }
    const sharedShape = (a,b) => {
      check(a.index===b.index && a.attributes.color!==b.attributes.color &&
        a.attributes.color.count===b.attributes.color.count &&
        ['position','normal','finish'].every(k=>a.attributes[k]===b.attributes[k]),
        'colour variant duplicated geometry or overwrote the original finish');
    };
    sharedShape(geo.solar,geo.warrior);
    for (const ghost of phantoms) sharedShape(geo.runner,ghost.body.geometry);
    for (const [name,machine] of Object.entries({...obstacles,scanner,rollers,pistons}))
      sharedShape(machine.geometry,switched[name].geometry);
    for (const geometry of [geo.runner,geo.solar,geo.warrior,drone.hull.geometry,
      obstacles.block.geometry,obstacles.low.geometry,obstacles.high.geometry,viaduct.geometry]) {
      const {position,normal,finish} = geometry.attributes;
      check(normal.count===position.count && finish.count===position.count &&
        normal.array.every(Number.isFinite) && finish.array.some(v=>v>0),'incomplete surface data');
    }
    check(roadway.image.width===2048 && roadway.image.height===1024 &&
      machined.colorSpace===THREE.NoColorSpace,'road detail or grain colour space');
    for (const map of [mat.spill.map,jets.children[0].material.map]) {
      const {width:w,height:h} = map.image;
      const pixels = map.image.getContext('2d').getImageData(0,0,w,h).data;
      const alpha = (x,y) => pixels[4*(y*w+x)+3];
      check(alpha(w/2,h/4) > 50,'missing glow');
      for (let x=0;x<w;x++) check(!alpha(x,0) && !alpha(x,h-1),'visible end of glow');
      for (let y=0;y<h;y++) check(!alpha(0,y) && !alpha(w-1,y),'visible side of glow');
    }
    drawCity(0);
    const start = towers.map(({mesh}) => mesh.instanceMatrix.array.slice());
    drawCity(CITY_LOOP);
    towers.forEach(({mesh,blocks,frontCount},i) => {
      check(mesh.instanceMatrix.count === blocks.length,'tower buffer capacity');
      check(mesh.instanceMatrix.array.every((v,j) => Math.abs(start[i][j]-v)<.0001),'skyline loop');
      const g = mesh.geometry, p = g.attributes.position, ids = g.index.array;
      check(frontCount>0 && frontCount<ids.length && frontCount%3===0,'tower index partition');
      const point = k=>new THREE.Vector3().fromBufferAttribute(p,ids[k]);
      const n = new THREE.Vector3();
      for (let j=frontCount;j<ids.length;j+=3) {
        THREE.Triangle.getNormal(point(j),point(j+1),point(j+2),n);
        check(n.z<-.99999 && !n.x && !n.y,'tower trim removed a side or front face');
      }
    });
    check(towers.some(({mesh,blocks}) => mesh.count > 0 && mesh.count < blocks.length),'tower culling');
    for (const scroll of [0,.25,.62,.99]) {
      drawCity(scroll*CITY_LOOP);
      for (const {mesh} of towers) {
        const matrices = mesh.instanceMatrix.array;
        for (let i=1;i<mesh.count;i++)
          check(matrices[16*i+14] <= matrices[16*(i-1)+14],'tower order across skyline wrap');
      }
    }
    steps(1);
    check(live.some(o => o.d > 140) && nextRow-dist >= 170,'short course view');
    lane = 1;
    draw(STEP);
    check(lens.x > 0 && (reducedMotion.matches || lens.x < 24),'visor eases into lane change');
    check(Object.values(distant).some(mesh => mesh.count > 0),'missing distant machines');
    for (const type of ['block','low','high']) {
      const visible = live.filter(o => o.type === type);
      check(obstacles[type].count===visible.filter(o=>o.d-dist<111).length &&
        distant[type].count===visible.filter(o=>o.d-dist>95).length,'machine detail transition');
    }
    // Sample within each stage, including the extra 20 seconds in stage six.
    const gusts = wind.material.uniforms;
    let strength = 0, height = 0, radius = 0;
    launch = 1;
    for (const seconds of [2,12,30,55,80,105,125,148,169,175,200,225,245,ANOMALY_AT+10]) {
      tier = STAGE_START.findLastIndex(t => seconds >= t);
      elapsed = seconds;
      speed = speedAt(seconds);
      draw(STEP);
      check(wind.visible === !reducedMotion.matches && runway.visible === wind.visible,
        'speed effects ignored motion preference');
      if (reducedMotion.matches) check(edgeMotion.z === 0,'edge blur ignored reduced motion');
      if (!wind.visible) continue;
      check(seconds>=ANOMALY_AT ? edgeMotion.z<radius : edgeMotion.z>radius,'blur progression');
      radius = edgeMotion.z;
      check(radius>2 && radius<=MAX_BLUR,'edge blur strength');
      check(seconds>=ANOMALY_AT ? gusts.force.value<strength && runway.scale.y<height :
        gusts.force.value>strength && runway.scale.y>height,'speed effects out of sync');
      check(wind.geometry.instanceCount <= wind.geometry.attributes.path.count,'wind buffer overflow');
      strength = gusts.force.value;
      height = runway.scale.y;
      draw(0);
      check(gusts.force.value === strength,'frame-dependent wind strength');
    }
    if (!reducedMotion.matches) {
      let lastCentre = 0;
      // Read the drawn vertices, so an unlit centre cannot pass just
      // because its target brightness was set correctly.
      const {attributes:{color},drawRange,index} = runway.geometry;
      for (let stage=3;stage<=10;stage++) {
        const outer = stage < 4 ? 0 : stage === 4 ? .6 : 1, centre = stage >= 7;
        tier = heat = stage-1;
        draw(0);
        const count = centre ? index.count : outer ? centreLane.start : sideLanes.start;
        check(drawRange.count === count,'lane lighting range at stage '+stage);
        const right = sideLanes.end-1, left = right-(sideLanes.end-sideLanes.first)/2;
        if (outer) check([left,right].every(i => Math.abs(color.getW(i)-outer)<.001),
          'uneven outer lane light at stage '+stage);
        if (centre) {
          const strength = color.getW(centreLane.end-1);
          check(strength > lastCentre && (strength === 1) === (stage === 10),'centre lane progression');
          lastCentre = strength;
        }
      }
    }
    reset();
    draw(STEP);
    check(edgeMotion.z === 0,'blur carried over on restart');
    check(!wind.visible || gusts.force.value < .25,'speed carried over on restart');
    check(!runway.visible || runway.geometry.drawRange.count === sideLanes.start,'lit lanes on restart');
    // One isolated press, with no earlier row to hide the transition.
    speed = 46;
    const press = place('high',0,130);
    const range = mesh=>mesh.geometry.attributes.revealRange;
    check(range(gantries)===range(gateLights) && range(obstacles.high)!==range(reflectionTracks[0].high) &&
      range(reflectionTracks[0].high)!==range(reflectionTracks[1].high),'reveal buffers shared between decks or detached from gantry');
    for (const t of [0,.25,.5,.75,1]) {
      dist = press.fadeDistance*t;
      draw(0);
      const opacity = t*t*(3-2*t);
      for (const mesh of [distant.high,gantries,gateLights])
        check(Math.abs(range(mesh).getY(0)-opacity)<.00001,'press or gantry popped into view');
    }
    dist = press.d-103;
    draw(0);
    check(range(distant.high).getX(0)===.5 && range(distant.high).getY(0)===1 &&
      range(obstacles.high).getY(0)===.5 && range(pistons).getY(6)===.5,'incomplete detail blend');
    dist = press.d-95;
    draw(0);
    check(!distant.high.count && range(obstacles.high).getY(0)===1,'detail blend never completed');
    const close = place('block',1,dist+speed);
    check(courseVisibility(close,dist-close.d)===1,'urgent hazard hidden');
    reset();
  }
  window.checkEdgeBlur = () => {
    startRound();
    prefs.motion = true;
    elapsed = STAGE_START[5];
    tier = heat = 5;
    speed = speedAt(elapsed);
    const gl = renderer.getContext();
    const {width:w,height:h} = renderer.domElement;
    const sceneTarget = composer?.readBuffer;
    if (sceneTarget) {
      const samples = gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES);
      const depth = gl.getInternalformatParameter(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,gl.SAMPLES);
      if (samples.includes(4) && depth.includes(4)) check(sceneTarget.samples===4,'missing scene MSAA');
      check(sceneTarget.width===w && sceneTarget.height===h,'scene resolution changed');
    }
    function pixels() {
      // Each render to the multisampled scene triggers a resolve, even
      // when the submitted material is invisible.
      let sceneWrites = 0;
      const submit = renderer.render;
      renderer.render = function(world,view) {
        if (sceneTarget && this.getRenderTarget()===sceneTarget) sceneWrites++;
        return submit.call(this,world,view);
      };
      try { renderScene(); } finally { renderer.render = submit; }
      check(sceneWrites===(prefs.bloom ? 1 : 0),'unexpected scene resolves');
      check(renderer.autoClear && !renderer.getRenderTarget(),'output pass leaked render state');
      const data = new Uint8Array(w*h*4);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
      return data;
    }
    for (const bloomEnabled of DARK ? [true,false] : [false]) {
      prefs.bloom = bloomEnabled;
      draw(0);
      check(edgeMotion.z>4,'weak high-speed blur');
      const blurred = pixels();
      if (bloomEnabled) check(composer.readBuffer===sceneTarget,'swapped away from antialiased target');
      edgeMotion.z = 0;
      const sharp = pixels();
      let left = false, right = false, bottom = false;
      for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
        const i = (y*w+x)*4;
        if (sharp[i] === blurred[i] && sharp[i+1] === blurred[i+1] && sharp[i+2] === blurred[i+2]) continue;
        if (x < w*.20) left = true;
        else if (x+1 > w*.80) right = true;
        else if (y < h*.20) bottom = true;
        else throw Error('edge blur reached the central view');
      }
      check(left && right && bottom,'missing motion blur at one or more edges');
    }
    prefs.motion = false;
    draw(0);
    check(edgeMotion.z === 0,'blur ignored camera motion setting');
  };
  function checkFirstContact() {
    const advance = t => steps(Math.round((ANOMALY_AT+t-elapsed)/STEP));
    startRound();
    advance(3.5);
    draw(1/60);
    const eye = camera.position.clone(), facing = camera.quaternion.clone(), fov = camera.fov;
    const steady = () => camera.position.distanceTo(eye)<.055 && camera.quaternion.angleTo(facing)<.008 && camera.fov===fov;
    const bright = siren.y;
    check(siren.x===1 && !$('gravity').hidden && $('gravity-hint').textContent.includes('switch'),
      'missing red alert or entry lesson');
    key('Escape');
    check($('brief-tip').textContent.includes('shift'),'missing lane switch lesson');
    resume();
    advance(4);
    draw(1/60);
    check((bright===siren.y)===reducedMotion.matches,'city pulse or reduced motion');
    // Seed 45 starts with the right wall moving into the centre.
    const first = live.find(o=>o.shift);
    check(first && first.x===LANE && first.shift.to===0,'unexpected first switch');
    check(!first.switched && !switched.block.count,'colour gave away the switch');
    advance(5.22);
    draw(1/60);
    renderScene();
    check(first.x>0 && first.x<LANE && first.d-dist>20,'switch did not slide');
    check(first.switched && switched.block.count===1 && switched.scanner.count===1 &&
      obstacles.block.count>0 && spillColours.includes(switchLight),'wrong machine changed colour');
    key('Escape');
    const x = first.x;
    tick(.5);
    check(first.x===x,'moving machine advanced on pause');
    resume();
    press('ArrowRight');
    advance(5.5);
    draw(1/60);
    check(first.x===0 && !first.shift && switched.block.count===1 && steady(),
      'switch missed lane, lost colour or moved camera');
    advance(6);
    check(state==='playing' && lane===1,'vacated lane stayed blocked');
    startRound();
    advance(6);
    check(state==='over' && $('lesson').textContent.includes('switch'),'new lane did not collide');
    startRound();
    power.shield = true;
    advance(6);
    check(state==='playing' && !power.shield && invuln>0,'shield missed moving wall');

    // Play the whole minute, steering only by the visible gaps. Inspect
    // each new row before movement and check every shard against both lanes.
    startRound();
    advance(3.2);
    const course = random.snapshot(), seen = new Set();
    let changes = 0, trails = 0, frameIndex = 0, machines = 0;
    while (state==='playing' && elapsed<CORE_AT+.18) {
      const hazards = live.filter(o=>HIT[o.type]);
      for (const o of hazards) {
        if (seen.has(o.d)) continue;
        seen.add(o.d);
        const row = hazards.filter(m=>m.d===o.d);
        machines += row.length;
        const moves = row.filter(m=>m.shift);
        check(row.length<=2 && moves.length<=1 && row.every(m=>obstacles[m.type]),'invalid machine row');
        for (const {shift,type} of moves) {
          changes++;
          const impact = o.d-HIT[type][1]-.4;
          const lead = (impact-shift.start)/speed;
          check(Math.abs(shift.from-shift.to)===LANE && !row.some(m=>m.x===shift.to) &&
            lead>=.55 && lead<=.75+STEP && (impact-shift.end)/speed>=.37,'unsafe lane switch');
        }
        const gold = live.filter(m=>m.type==='shard' && Math.abs(m.d-o.d)<7);
        if (gold.length) trails++;
        check(gold.every(s=>s.y<1 && !row.some(m=>s.x===m.x || s.x===m.shift?.to)),
          'gold overlaps machine or destination');
      }
      if (!(frameIndex++%12)) {
        const near = hazards.filter(o=>o.d>dist && o.d-dist<speed*.54);
        if (near.length) {
          const target = [lane,0,-1,1].find(l=>near.every(o=>Math.abs(l*LANE-o.x)>=1.45));
          if (target!==undefined && target!==lane) press(target>lane?'ArrowRight':'ArrowLeft');
        }
      }
      steps(1);
      if (!(frameIndex%60)) {
        draw(1/60);
        const banking = elapsed>BREACH_AT-.68 && !director.fixed && prefs.camera==='Directed';
        check(steady()!==banking && !director.shot,'unexpected First Contact camera at '+elapsed);
        check($('duel').hidden && phantoms.every(g=>!g.body.visible && !g.panel),'early Hunter or Phantom');
        check($('gravity').hidden===(elapsed>=ANOMALY_AT+15),'First Contact hint duration');
      }
      check(speed>=speedAt(STAGE_START[6]) && speed<=speedAt(STAGE_START[7]),'outside stage seven speeds');
    }
    check(seen.size>=78 && seen.size<=84 && machines>=135 && machines<=165,'First Contact density');
    check(state==='playing' && changes>12 && changes<seen.size-10 && trails>4 &&
      !live.length && random.snapshot()===course,'First Contact exit or course RNG at '+elapsed);
    check(duel.armed && !power.shield && !tunnel,'missing Breach Core');
    advance(60.25);
    draw(1/60);
    check(tier===11 && speed===46 && siren.x===1 && !phantoms.some(g=>g.body.visible) &&
      intercept.hull.visible && !$('duel').hidden,'handoff to Intercept');
  }

  // React only to a visible warning or pad, with the regular movement keys.
  function playIntercept(bonus=true,attack=true) {
    const {attack:a,pad:p,time:t} = duel;
    const steer = target=>{
      for (let i=0;i<Math.abs(target-lane);i++) press(target>lane ? 'ArrowRight' : 'ArrowLeft');
    };
    if (attack && p && !p.used && (!p.bonus || bonus)) {
      steer(p.target);
      const lead = p.at-t-(p.bonus ? .24 : 0);
      if (lead<.4 && lead>.2 && grounded) press('Space');
      if (!grounded && !slideQueued && (p.bonus ? p.dodged : lead<.12)) press('ArrowDown');
    } else if (a && !a.fired) {
      const machine = live.find(o=>HIT[o.type] && Math.abs(o.d-dist-(a.at-t)*speed)<1);
      steer([lane,0,-1,1].find(l=>l!==a.target && l*LANE!==machine?.x));
    } else if (p && !p.bonus) steer(p.target);
  }

  window.checkIntercept = () => {
    const before = JSON.stringify(localStorage);
    const reach = at=>steps(Math.round((at-elapsed)/STEP));
    for (const side of [-1,0,1]) {
      startRound();
      check(tier===10 && elapsed===DUEL_AT-8 && !duel.armed && !duel.phase,'Intercept practice entry');
      if (side) press(side<0 ? 'ArrowLeft' : 'ArrowRight');
      power.shield = true;
      reach(CORE_AT-.18);
      draw(1/60);
      const wall = intercept.wall;
      check(intercept.keys.every(k=>k.visible) && wall.isInstancedMesh && wall.visible &&
        wall.count===30,'incomplete gate');
      for (let j=0;j<wall.count;j++) {
        const v = wall.instanceMatrix.array, k = j*16;
        check(Math.abs(v[k+12]-(Math.floor(j/5)-2.5)*1.2)<.0001 &&
          Math.abs(v[k+13]-(.59+j%5*1.18))<.0001,'gap in the crash wall');
      }
      press('Space');
      reach(CORE_AT+.15);
      check(duel.armed && !power.shield && !grounded,'missed airborne pickup');
      if (side===0) press('ArrowDown');
      reach(BREACH_AT-.26);
      if (side>0) press('Space');
      reach(BREACH_AT-STEP);
      draw(STEP);
      const eye = camera.position.clone(), facing = camera.quaternion.clone();
      steps(2);
      draw(STEP*2);
      check(eye.distanceTo(camera.position)<.6 && facing.angleTo(camera.quaternion)<.18,'cut at impact');
      reach(BREACH_AT+.2);
      draw(1/60);
      check(!shieldMesh.visible && intercept.forks.every(f=>f.scale.z>1) && duel.phase==='impact' && player.visible && !wreck.group.visible &&
        intercept.roof.visible && intercept.roof.parent===player,
        'gate could be escaped or destroyed the cube');
      const d = dist;
      reach(BREACH_AT+2.2);
      draw(1/60);
      check(dist>d+30 && !wall.visible && !wall.count && intercept.hull.visible && eclipse.visible,'eclipse reveal');
      reach(DUEL_AT-.8);
      draw(1/60);
      check(!$('versus').hidden && $('duel').hidden && !live.length,'VS shot');
      renderScene();
      reach(DUEL_AT+.4);
      draw(1/60);
      check(duel.phase==='fight' && duel.hp===ARMOUR && !$('duel').hidden && $('versus').hidden &&
        !Object.values(power).some(Boolean) && visorGlow.r>visorGlow.g,'combat handoff');
    }
    key('Escape');
    const frozen = duel.time;
    tick(.25);
    check(duel.time===frozen && $('brief-tip').textContent.includes('six'),'pause or lesson');
    resume();
    steps(120*13);
    check(state==='over' && $('lesson').textContent.includes('pulse'),'unanswered attack');
    startRound();
    reach(DUEL_AT+.1);
    for (let i=0;i<650;i++) {
      playIntercept(false,false);
      if (duel.pad && !duel.pad.bonus && grounded) press('ArrowDown');
      steps(12);
    }
    check(state==='playing' && tier===11 && duel.time>60 && duel.hp===ARMOUR,
      'ground slides dealt damage or elapsed time ended combat');
    for (const bonus of [true,false]) {
      startRound();
      reach(DUEL_AT+.1);
      let hits = 0, bonusHits = 0, last = null, attacks = 0, priorBonus = 0, machines = 0;
      let incoming = false, outgoing = false, waveSeen = false, launched = null;
      const origin = new THREE.Vector3();
      for (let n=0;n<120*120 && duel.phase==='fight';n++) {
        if (n%12===0) playIntercept(bonus);
        const hp = duel.hp;
        steps(1);
        check(state==='playing' && !power.shield && !live.some(o=>o.mesh),'combat interrupted '+duel.time);
        if (duel.attack?.fired && duel.attack!==last) {
          if (duel.index===duel.bonusIndex) {
            check(duel.pad?.bonus && duel.pad.target===duel.attack.target && priorBonus!==duel.index,
              'missing, misplaced or repeated bonus');
            priorBonus = duel.index;
          }
          const machine = live.find(o=>HIT[o.type] && Math.abs(o.d-dist)<1);
          if (machine) {
            check(duel.index>=2 && duel.index<=5 && machine.x!==duel.attack.target*LANE &&
              machine.d-machine.placedAt>speed*1.7 && machine.fadeDistance>0,'unsafe Intercept machine');
            machines++;
          }
          if (duel.index===6) check(machines===duel.round+1,'missing mid-volley obstacle');
          if (duel.index===1 && last) check(Math.abs(duel.attack.at-last.at-4.25)<STEP,'reload gap');
          last = duel.attack;
          attacks++;
        }
        if (duel.hp!==hp) {
          hits++;
          if (duel.shot.damage===15) bonusHits++;
          check(duel.hp>0 && duel.hp===Math.max(1,hp-duel.shot.damage),'damage cap');
        }
        // Inspect the first volley at 20 Hz, then sample the rest of the fight.
        if (n%(duel.round<1 ? 6 : 24)===0 || duel.hp!==hp) {
          draw(1/60);
          const {laser,wave,beam,muzzle,impact} = intercept;
          if (laser.visible) {
            check(!wave.visible && laser.position.y>.3 && !duel.attack.fired,'invalid airborne pulse');
            if (!incoming) renderScene();
            incoming = true;
          }
          if (wave.visible) {
            check(wave.position.x===duel.attack.target*LANE && (wave.position.z>=0)===duel.attack.fired,
              'wave crossed the runner out of sync with damage');
            waveSeen = true;
          }
          if (beam.visible) {
            check(!duel.shot.landed && beam.position.z<muzzle.z &&
              beam.geometry===(duel.shot.damage===15 ? intercept.goldRail : intercept.rail),'rail shot');
            if (launched===duel.shot) check(origin.equals(muzzle),'cannon dragged an airborne shot');
            else { launched = duel.shot; origin.copy(muzzle); }
            if (!outgoing) renderScene();
            outgoing = true;
          }
          if (duel.hp!==hp) check(impact.visible && !beam.visible,'rail impact out of sync');
        }
      }
      check(incoming && waveSeen && outgoing,'missing Intercept projectile phase');
      check(duel.phase==='escape' && duel.hp<=5 && duel.time>=60 && (bonus ?
        attacks===42 && hits===21 && bonusHits===7 : attacks===72 && hits===24 && !bonusHits),'combat pacing');
      const runout = dist, points = score, beforeLane = lane;
      press(lane===1 ? 'ArrowLeft' : 'ArrowRight');
      steps(120);
      draw(1/60);
      check(dist>runout+41 && score>points+41 && speed<46 && speed>41.5 && lane!==beforeLane &&
        Math.abs(px-lane*LANE)<.1,'run or steering stalled during retreat');
      check(intercept.warning.visible && intercept.warning.children.length===2 && intercept.optic.scale.y<.4 &&
        intercept.scars.every(s=>s.visible) && !hunter.hits,'retreat');
      if (lane) press(lane===1 ? 'ArrowLeft' : 'ArrowRight');
      steps(360);
      draw(1/60);
      check(!duel.phase && !duel.armed && !intercept.group.visible && !intercept.roof.parent && siren.x===0 && speed===41.5,
        'road not restored');
      reach(DUEL_END+.2);
      draw(1/60);
      check(tier===12 && gravityTunnel.visible && !tunnel && !duel.armed,'Reversal handoff');
    }
    check(before===JSON.stringify(localStorage),'Intercept practice changed saves');
  };
  window.checkReversal = () => {
    const savedBefore = JSON.stringify(localStorage);
    const reach = t => steps(Math.round((DUEL_END+t-elapsed)/STEP));
    const project = point => {
      camera.updateMatrixWorld();
      return point.clone().project(camera);
    };
    startRound();
    check(tier===11 && elapsed===DUEL_END-2,'reversal practice entry');
    reach(2.9);
    draw(1/60);
    const during = elapsed;
    key('Escape');
    tick(1);
    check(state==='paused' && elapsed===during && director.shot && landing.visible,'paused transfer');
    resume();
    reach(4.2);
    draw(1/60);
    check(gravityTunnel.visible && headlights.visible && !trains.visible && !tunnel &&
      tier===12 && Math.abs(runnerWorld.y+player.position.y-CEILING)<1e-5,'ceiling landing');
    // On contact with the ceiling a buffered jump should still fire.
    press('Space'); steps(77); press('Space'); steps(10);
    check(!grounded && vy>0 && !jumpBuffer,'inverted jump buffer');
    press('ArrowDown'); steps(8);
    draw(1/60);
    check(grounded && slideTimer>0 && runnerWorld.y>CEILING-.5,'inverted dive');
    power.shield = true;
    reach(6.25);
    check(state==='playing' && !power.shield && invuln>0,'inverted shield');
    draw(1/60);
    reach(8.5);
    check(state==='over' && wreck.group.visible,'upright runner passed ceiling press');
    draw(FREEZE);
    renderScene();
    const visor = project(wreck.face.getWorldPosition(new THREE.Vector3()));
    check(Math.abs(visor.x)<1 && Math.abs(visor.y)<1 && Math.abs(visor.z)<1,'inverted wreck outside view');

    let replay;
    for (const mode of cameraModes) {
      prefs.camera = mode;
      startRound();
      draw(0);
      check(!director.shot && !wreck.group.visible && surface.position.y===0 && $('gravity').hidden,
        'stale gravity on restart');
      reach(1);
      press('ArrowRight');
      for (const t of [2,2.45,2.9,3.35,3.82]) {
        reach(t);
        draw(1/60);
        const cube = project(runnerWorld);
        check(Math.abs(cube.x)<.95 && Math.abs(cube.y)<.95 && Math.abs(cube.z)<1 &&
          camera.position.y>0 && camera.position.y<CEILING && ribs.count<=ribs.instanceMatrix.count,
          'transfer framing '+mode+' '+t);
        const up = new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion);
        const directed = mode==='Directed' && !reducedMotion.matches;
        if (t===2.9) check(directed ? Math.abs(up.y)<.02 : up.y>.85,'mid-transfer roll');
        if (t>3.8) check(cube.x>0 && (directed ? up.y<-.85 : up.y>.85),'steering or roll');
        if (mode==='Directed' && t===2.9) renderScene();
      }
      press('ArrowLeft');
      const script = [];
      for (const [at,kind] of reversalRows) {
        reach(at-(kind==='low' ? .35 : .3));
        const shard = live.find(o=>o.type==='shard' && Math.abs(o.d-dist-(DUEL_END+at-elapsed)*speed)<.01);
        check(shard && !tunnel && !railPickup,'missing gold path '+at);
        const action = kind==='low' ? 'Space' : kind==='high' ? 'ArrowDown' :
          shard.x>lane*LANE ? 'ArrowRight' : 'ArrowLeft';
        script.push(action);
        press(action);
        reach(at);
        draw(1/60);
        check(state==='playing' && !power.shield && !invuln,'failed '+kind+' at '+at);
        if (kind==='low') check(py>1.9 && (gravityBlend(at)===1 ? runnerWorld.y<CEILING-2 : runnerWorld.y>2),'jump direction');
        if (kind==='high') check(slideTimer>0,'missed slide');
        if (at===21.1) {
          reach(23.7);
          draw(1/60);
          check(!live.length && landing.visible && !headlights.visible,'blocked return flight');
          reach(24.7);
          draw(1/60);
          check(!director.shot && surface.position.y===0 && runnerWorld.y<1,'floor recovery');
        }
      }
      reach(59.75);
      draw(1/60);
      check(state==='playing' && $('gravity').hidden && shards>=110 &&
        !live.some(o=>HIT[o.type]),'blocked approach to Polarity');
      reach(60.5);
      draw(1/60);
      check(tier===13 && !$('gravity').hidden && !tunnel && live.some(o=>o.type==='shard'),'Polarity handoff');
      const result = JSON.stringify([script,score,shards,dist]);
      replay ??= result;
      check(replay===result,'camera mode changed the course or score');
    }
    check(savedBefore===JSON.stringify(localStorage),'reversal practice changed saves');
  };
  window.checkPolarity = () => {
    const before = JSON.stringify(localStorage);
    const reach = t => steps(Math.round((REVERSAL_END+t-elapsed)/STEP));
    const act = (t,action) => { reach(t); press(action); };
    let finish;
    for (const mode of cameraModes) for (const upper of [false,true]) {
      prefs.camera = mode;
      startRound();
      draw(0);
      check(elapsed===REVERSAL_END-2 && !tookCeiling && !cuts.length && !panels.visible,'Polarity restart');
      reach(3.8);
      draw(1/60);
      check(tier===13 && upGates.count===1 && flatGates.count===2 && !live.length &&
        Math.abs(forkLane)===1 && gravityTunnel.visible && !tunnel,'fork preview');
      if (upper) press(forkLane===1 ? 'ArrowRight' : 'ArrowLeft');
      reach(5.55);
      draw(1/60);
      check(tookCeiling===upper && landing.visible===upper && !live.length,'fork selection');
      if (upper && mode==='Directed') {
        key('Escape'); resume();
        check(tookCeiling && director.shot,'lost fork on pause');
      }
      reach(7.8);
      draw(1/60);
      check((runnerWorld.y>6)===upper && live.filter(o=>HIT[o.type]).length===3 &&
        live.every(o=>!HIT[o.type] || o.type===(upper?'high':'low')),'inactive deck leaked');
      if (upper) {
        act(8.4,'ArrowDown');
        act(9.85,forkLane===1 ? 'ArrowLeft' : 'ArrowRight');
        act(11.65,'Space');
      } else {
        act(8.35,'Space');
        act(11.7,'ArrowDown');
        act(15.25,'Space');
      }
      reach(16.95);
      draw(1/60);
      check(state==='playing' && grounded && !director.shot && runnerWorld.y<1 &&
        !live.length && shards===(upper?30:20),'branch recovery '+mode+' '+upper+' '+shards);
      reach(18);
      draw(1/60);
      check(upGates.count===3 && !flatGates.count && landing.visible,'missing compulsory gate');
      if (mode==='Directed') renderScene();
      reach(21.9);
      draw(1/60);
      check(runnerWorld.y>11 && !track.visible && panels.visible && !rails.visible &&
        !runway.visible && !dashes.visible && cuts[0].from<dist && cuts[0].to>dist,'floor bypass');
      act(22.1,'Space');
      act(24.25,'ArrowDown');
      const firstGate = forkLane;
      reach(31);
      check(forkLane===-firstGate && !tookCeiling,'gate did not switch');
      if (upper) press(forkLane===1 ? 'ArrowRight' : 'ArrowLeft');
      for (const [at,kind] of [...(upper ? sprintUpper : sprintFloor),...sprintBypass]) {
        reach(30+at-.35);
        const shard = live.find(o=>o.type==='shard' && Math.abs(o.d-dist-.35*speed)<.01);
        check(shard && tookCeiling===upper,'sprint route '+at);
        if (shard.x!==lane*LANE) press(shard.x>lane*LANE ? 'ArrowRight' : 'ArrowLeft');
        if (kind==='high') press('ArrowDown');
        if (kind==='low') press('Space');
      }
      reach(59.75);
      draw(1/60);
      check(state==='playing' && !director.shot && panels.visible && track.visible && tiledSpan.x>0 &&
        runnerWorld.y<1 && shards>=(upper?100:80) && !live.some(o=>HIT[o.type]),'Polarity exit');
      reach(60.5);
      draw(1/60);
      check(tier===14 && panels.visible && !tunnel && !gravityTunnel.visible,'Fault Line handoff');
      const result = JSON.stringify([elapsed,dist,speed,Math.floor(score)-shards*25]);
      finish ??= result;
      check(finish===result,'route timing or points differed');
    }
    startRound();
    reach(9);
    check(state==='over' && !tookCeiling,'missed floor roller');
    check(before===JSON.stringify(localStorage),'Polarity changed saves');
  };
  window.checkFaultLine = () => {
    const savedBefore = JSON.stringify(localStorage);
    const reach = t => steps(Math.round((POLARITY_END+t-elapsed)/STEP));
    const begin = () => {
      startRound();
      draw(0);
      check(elapsed===POLARITY_END-2 && !falling && !rescueEnd && !cuts.length && track.visible && tiledSpan.x>0,'Fault Line restart');
      reach(.25);
      check(tier===14 && speed===46 && !tunnel && faults.length===33,'Fault Line entry');
    };
    const point = new THREE.Vector3();
    begin();
    const first = faults[0];
    check(first.stage==='solid','first panel not solid');
    reach(3.65);
    draw(1/60);
    check(first.stage==='cracking' && fractures.visible && !missingDeck(0,first.centre),'first warning');
    reach(3.9);
    draw(1/60);
    check(first.stage==='falling' && !!missingDeck(0,first.centre) &&
      fractures.visible!==reducedMotion.matches,'first collapse');
    const frozen = elapsed;
    key('Escape'); tick(1);
    check(state==='paused' && first.stage==='falling' && elapsed===frozen,'fall advanced on pause');
    resume();
    reach(4.26);
    draw(1/60);
    check(first.stage==='gone' && !fractures.visible && !runway.visible && !track.visible &&
      !rails.visible && !dashes.visible && panels.visible && ground.position.y<0,'gap still filled');
    reach(5);
    draw(.25);
    renderScene();
    check(state==='over' && falling && !wreck.group.visible && player.position.y<0,'ignored missing support');
    draw(FREEZE);
    check(wreck.time===FREEZE && player.position.y<-8,'unfinished fall');

    begin();
    power.shield = true;
    reach(4.4);
    check(rescueEnd>cuts[0].to && !power.shield && !grounded && !missingDeck(px,rescueEnd),'shield launch');
    press('ArrowDown'); press('ArrowRight');
    reach(5.55);
    draw(1/60);
    check(state==='playing' && grounded && !rescueEnd && !missingDeck(px,dist) && !slideTimer,'shield landing');
    reach(8);
    check(state==='over' && falling,'shield saved two falls');

    for (const mode of cameraModes) for (const timing of ['early','middle','late']) {
      prefs.camera = mode;
      begin();
      const rng = random.snapshot();
      for (const [i,[at,kind]] of faultPattern.entries()) {
        const event = faults[i];
        reach(at-.75);
        const shard = live.find(o=>o.type==='shard' && Math.abs(o.d-event.centre)<.01);
        check(shard && !tunnel && !railPickup,'missing shard cue '+at);
        if (lane*LANE!==shard.x) press(shard.x>lane*LANE ? 'ArrowRight' : 'ArrowLeft');
        if (kind==='jump') {
          const lead = timing==='middle' ? .35 : timing==='early' ? event.early-STEP : event.late+STEP;
          reach(at-lead);
          draw(1/60);
          check(!$('jump-cue').hidden && launchPads.visible && grounded,'invalid jump prompt '+at);
          press('Space');
        }
        if (kind==='high') { reach(at-.3); press('ArrowDown'); }
        reach(at);
        draw(1/60);
        check(state==='playing' && !power.shield && !rescueEnd && !invuln,'failed '+kind+' '+at+' '+timing);
        if (kind==='jump') {
          check(!grounded && py>1 && missingDeck(px,dist) &&
            !runway.visible,'support leaked into gap');
          for (const mesh of [shadows,pools]) for (let j=0;j<mesh.count;j++) {
            const m = mesh.instanceMatrix.array;
            check(!missingDeck(m[16*j+12],dist-m[16*j+14]),'shadow over missing deck');
          }
          if (i===2 && mode==='Directed' && timing==='middle') renderScene();
        }
        camera.updateMatrixWorld();
        point.copy(runnerWorld).project(camera);
        check(Math.abs(point.x)<1 && Math.abs(point.y)<1 && Math.abs(point.z)<1,'runner left frame');
        check(panels.count<=panels.instanceMatrix.count && fractures.count<=fractures.instanceMatrix.count,
          'panel pool overflow');
        if (i===5) check(rng===random.snapshot(),'faults changed course RNG');
        if (kind==='edge' || kind==='sides') {
          reach(at+.4);
          draw(1/60);
          check(faults[nextFault]===event && (at+.4<15 ?
            !$('gravity').hidden && $('gravity-title').textContent==='HOLD LANE' : $('gravity').hidden),
            'incorrect lane cue at '+at);
        }
      }
      reach(69.45);
      check(state==='playing' && grounded && !live.some(o=>HIT[o.type]) &&
        (timing!=='middle' || shards===221),'missing exit road or shards '+shards);
      invuln = 1;
      reach(70.2);
      draw(1/60);
      check(tier===15 && panels.visible && !pylons.visible && flights.length===30,'Freefall handoff');
    }
    check(savedBefore===JSON.stringify(localStorage),'Fault Line changed saves');
  };
  window.checkFreefall = () => {
    const savedBefore = JSON.stringify(localStorage);
    const reach = t => steps(Math.round((FAULT_END+t-elapsed)/STEP));
    const begin = () => {
      startRound();
      draw(0);
      check(elapsed===FAULT_END-2 && !flights.length && !rescueEnd && !landingFrame.visible,'Freefall restart');
      reach(1);
      check(tier===15 && flights.length===30 && !tunnel,'Freefall entry');
    };
    if (DARK) {
      // At this aspect a thin wind streak could poison the entire bloom pass.
      startRound();
      while (state==='playing' && elapsed<FAULT_END+8.53) {
        const gap = flights[nextFlight];
        if (gap && Math.abs((gap.centre-dist)/speed-.35)<STEP) press('Space');
        steps(2);
        draw(1/60);
      }
      renderScene();
      const gl = renderer.getContext(), pixel = new Uint8Array(4);
      gl.readPixels(100,100,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      check(state==='playing' && wind.visible && prefs.bloom && pixel[0]+pixel[1]+pixel[2]>0,
        'Freefall blackout at second takeoff');
    }
    begin();
    reach(6);
    check(state==='over' && falling,'walked across air');
    begin();
    power.shield = true;
    reach(6.4);
    check(state==='playing' && !rescueEnd && !power.shield && grounded && !missingDeck(px,dist),'ferry rescue');
    reach(8.5);
    press('Space');
    reach(9.4);
    check(state==='over' && falling,'landed beside moving platform');

    for (const mode of cameraModes) for (const lead of [.47,.35,.23]) {
      prefs.camera = mode;
      begin();
      for (const [i,f] of flights.entries()) {
        reach(f.at-lead);
        draw(1/60);
        check(nextFlight===i && grounded && !$('jump-cue').hidden && landingFrame.visible &&
          steerArrow.visible===(f.path!==lane) && !tunnel,'jump preview '+i);
        if (i===0 && mode==='Directed' && lead===.35) {
          renderScene();
          const time = elapsed, target = airTarget.clone();
          key('Escape'); tick(1);
          check(state==='paused' && elapsed===time && target.equals(airTarget),'moving target on pause');
          resume();
        }
        press('Space');
        reach(f.at-.05);
        draw(1/60);
        if (i===0 || i===3) {
          check((Math.abs(camera.position.x)>1)===(!reducedMotion.matches && mode==='Directed'),'aerial view');
        }
        camera.updateMatrixWorld();
        for (const marker of [runnerWorld,airTarget]) {
          const p = marker.clone().project(camera);
          check(Math.abs(p.x)<1 && Math.abs(p.y)<1 && Math.abs(p.z)<1,'flight framing '+mode+' '+i);
        }
        for (let j=0;j<Math.abs(lane-f.path);j++) press(lane<f.path?'ArrowRight':'ArrowLeft');
        const predicted = dist-airTarget.z, x = airTarget.x;
        for (let j=0;j<90 && !grounded && state==='playing';j++) steps(1);
        check(state==='playing' && grounded && !missingDeck(px,dist) && !rescueEnd &&
          Math.abs(dist-predicted)<.001 && Math.abs(x-(f.pad ? ferryX(f.pad,dist) : f.path*LANE))<.001,
          'touchdown prediction '+mode+' '+lead+' '+i);
        if (f.pad) {
          reach(f.at+.83);
          draw(1/60);
          check(Math.abs(px-ferryX(f.pad,dist))<.01 && ferryTiles.visible &&
            ferryTiles.count<=ferryTiles.instanceMatrix.count,'drifting off platform');
        }
      }
      reach(69.45);
      draw(1/60);
      check(state==='playing' && nextFlight===30 && !director.shot && !ferryTiles.visible &&
        (lead!==.35 || shards===150) && !live.some(o=>HIT[o.type]),'Freefall exit '+shards);
      reach(72);
      draw(1/60);
      check(splitSize && tier===16 && track.visible && !flights.length && !cuts.length,'Reflection handoff');
    }
    check(savedBefore===JSON.stringify(localStorage),'Freefall saved progress');
  };
  window.checkReflection = () => {
    const before = JSON.stringify(localStorage);
    const reach = t => steps(Math.round((FREEFALL_END+t-elapsed)/STEP));
    const begin = () => {
      startRound();
      draw(0);
      check(elapsed===FREEFALL_END-2 && !splitSize && $('divider').hidden && camera.layers.mask===1 &&
        !hitTrack && !live.length,'Reflection restart');
      reach(2);
      draw(1/60);
      const {width:w,height:h} = renderer.domElement;
      check(tier===16 && stacked===(w<=h) && splitSize===Math.floor(Math.max(w,h)/2) &&
        !tunnel && !$('divider').hidden && camera.layers.mask===3 && secondCamera.layers.mask===5,
        'Reflection entry');
    };
    const framePair = () => {
      draw(1/60);
      let updates = 0;
      const update = scene.updateMatrixWorld;
      scene.updateMatrixWorld = function(force) {
        updates++;
        return update.call(this,force);
      };
      try { renderScene(); } finally { scene.updateMatrixWorld = update; }
      check(updates===(twinGravity ? 2 : 1) && scene.matrixWorldAutoUpdate,'split world updates');
      const gl = renderer.getContext(), {width:w,height:h} = renderer.domElement;
      check(!renderer.getScissorTest() && renderer.getRenderTarget()===null &&
        renderer.getViewport(new THREE.Vector4()).equals(new THREE.Vector4(0,0,w,h)) &&
        (!composer || composer.passes[0].enabled),'split render state leaked');
      const pixels = new Uint8Array(4);
      const read = (x,y) => {
        gl.readPixels(Math.floor(x*w),Math.floor(y*h),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        return pixels[0]+pixels[1]*256+pixels[2]*65536;
      };
      let differences = 0;
      for (let i=1;i<=15;i++) {
        const u = i/16;
        if (stacked ? read(.32,.5+u/2)!==read(.32,u/2) : read(.16,u)!==read(.66,u)) differences++;
      }
      check(differences>2 && gl.getError()===gl.NO_ERROR,'missing secondary render');
    };
    begin();
    reach(4.5);
    framePair();
    const freeze = elapsed;
    key('Escape'); tick(1);
    check(state==='paused' && splitSize && elapsed===freeze,'paired pause');
    resume();
    power.shield = true;
    reach(5.2);
    check(state==='playing' && !power.shield && invuln>0 && !live.some(o=>o.track && o.x===0),
      'twin collision charged twice');
    reach(7.4);
    draw(0);
    check(state==='over' && !splitSize && hitTrack===1 && camera.layers.mask===3,'paired wipeout');
    for (const loseOn of [1,2]) {
      begin();
      reach(4.65); press('Space');
      reach(6.9); press('ArrowDown');
      reach(9.05); press(pairLane>0?'ArrowRight':'ArrowLeft');
      reach(11.1);
      const hazard = live.find(o=>o.track===loseOn);
      check(hazard && hazard.type==='block','missing fork blocker');
      for (let i=0;i<Math.abs(lane-hazard.x/LANE);i++) press(lane*LANE<hazard.x?'ArrowRight':'ArrowLeft');
      reach(11.8);
      draw(.05);
      renderScene();
      check(state==='over' && hitTrack===loseOn && !splitSize && $('divider').hidden &&
        camera.layers.mask===(1 | 1<<loseOn),'wrong impact view');
    }
    let replay;
    for (const mode of cameraModes) {
      prefs.camera = mode;
      begin();
      const path = [];
      for (const [i,[at,kind]] of reflectionPattern.entries()) {
        reach(at-.6);
        draw(1/60);
        const row = live.filter(o=>o.track);
        check(row.length && row.every(o=>Math.abs(o.d-dist-.6*speed)<.01),'row timing '+at);
        const safe = [-1,0,1].filter(l=>!row.some(o=>o.type==='block' && o.x===l*LANE));
        check(safe.length===(i<2?3:1),'ambiguous route '+at);
        const target = i<2 ? 0 : safe[0];
        for (const [j,rig] of reflectionTracks.entries()) {
          const members = row.filter(o=>o.track===j+1);
          check(members.length && rig.shadows.count===members.length && rig.lights.count===members.length &&
            rig.edges.visible && rig.block.count===members.filter(o=>o.type==='block').length,'view isolation');
          check(camera.layers.test(rig.block.layers)===(j===0) &&
            secondCamera.layers.test(rig.block.layers)===(j===1),'camera masks');
          check(kind==='lane' || members.some(o=>o.type===kind && o.x===target*LANE),'no shared move');
        }
        if (kind==='lane' && i>=4) check(!shardBatch.visible,'reward revealed lane');
        if (i===3) {
          const bloom = prefs.bloom;
          prefs.bloom = mode==='Directed';
          framePair();
          prefs.bloom = bloom;
        }
        path.push(target);
        if (lane!==target) press(target>lane?'ArrowRight':'ArrowLeft');
        reach(at-.35);
        if (kind==='low') press('Space');
        if (kind==='high') press('ArrowDown');
        reach(at+.6);
        check(state==='playing' && shards===5*(i+1) && !invuln &&
          Math.abs(score-dist-shards*25)<.001,'duplicate reward or unreachable pair '+at);
      }
      reach(69.7);
      draw(1/60);
      renderScene();
      check(splitSize && !live.some(o=>HIT[o.type]) && !tunnel,'early rejoin');
      reach(70.5);
      draw(1/60);
      check(tier===17 && splitSize && secondDirector.shot && !nextPair,'Paradox handoff');
      const result = JSON.stringify([path,dist,shards,score]);
      replay ??= result;
      check(result===replay,'paired replay changed');
    }
    check(before===JSON.stringify(localStorage),'Reflection changed saves');
  };
  window.checkParadox = () => {
    const before = JSON.stringify(localStorage);
    const reach = t => steps(Math.round((REFLECTION_END+t-elapsed)/STEP));
    const begin = () => {
      startRound();
      draw(0);
      check(elapsed===REFLECTION_END-2 && !twinGravity && !hitTrack && !secondDirector.shot,'Paradox restart');
      reach(1.9);
      draw(1/60);
      check(splitSize && tier===17 && Math.abs(twinGravity-.5)<.01 && !live.length,'turn clearance');
      check(Math.abs(camera.rotation.z)<.02 &&
        (Math.abs(secondCamera.rotation.z)>.1)===(prefs.camera==='Directed' && !director.fixed),'camera bank');
    };
    begin();
    renderScene();
    const frozen = secondCamera.quaternion.clone();
    key('Escape'); tick(1);
    check(state==='paused' && secondCamera.quaternion.angleTo(frozen)<.001,'turn advanced on pause');
    resume();
    reach(5.6);
    draw(1/60);
    renderScene();
    check(state==='over' && hitTrack===2 && !splitSize && surface.scale.y===-1 &&
      twinRoad.position.y===CEILING && camera.layers.mask===5,'ceiling impact');
    begin();
    power.shield = true;
    reach(5.6);
    check(state==='playing' && !power.shield && invuln>0,'ceiling shield');
    reach(7.9);
    draw(1/60);
    check(state==='over' && hitTrack===1 && !splitSize && surface.scale.y===1,'floor impact');

    for (const mode of cameraModes) for (const option of ['low','high']) {
      prefs.camera = mode;
      begin();
      for (const [i,[at,kind]] of paradoxPattern.entries()) {
        reach(at-.35);
        draw(1/60);
        check(twinGravity===1 && !tunnel && splitSize && nextPair===i+1,'Paradox row '+i);
        const row = live.filter(o=>o.track);
        check(row.length && row.every(o=>Math.abs(o.d-dist-.35*speed)<.01),'paired row timing');
        let move = kind, target = 0;
        if (kind==='fork') {
          const choice = row.find(o=>o.type===option);
          check(choice && row.filter(o=>o.x===0 && o.type==='block').length===2 &&
            !shardBatch.visible && gantries.layers.mask===(1<<row.find(o=>o.type==='high').track),'fork or press frame');
          target = choice.x/LANE;
          move = option;
        }
        if (target!==lane) press(target>lane?'ArrowRight':'ArrowLeft');
        if (move==='low') press('Space');
        if (move==='high') press('ArrowDown');
        reach(at);
        draw(1/60);
        check(state==='playing' && Math.abs(px-target*LANE)<.015 &&
          Math.abs(twinAnchor.y+runnerWorld.y-CEILING)<.001,'opposite gravity '+i);
        for (const [cam,point] of [[camera,runnerWorld],[secondCamera,twinAnchor]]) {
          cam.updateMatrixWorld();
          const projected = point.clone().project(cam);
          check(Math.abs(projected.x)<1 && Math.abs(projected.y)<1 && Math.abs(projected.z)<1,'twin framing');
        }
        if (i===0 && option==='low') {
          renderScene();
          check(!surface.position.y && !twinRoad.position.y && !renderer.getScissorTest(),'ceiling leaked');
        }
        reach(at+.81);
        check(shards===5*(i+1) && Math.abs(score-dist-shards*25)<.001,'fork reward '+i+' '+shards);
      }
      power.shield = true;
      press('ArrowRight');
      reach(68);
      draw(1/60);
      if (mode==='Directed') renderScene();
      check(splitSize && !twinGravity && !secondDirector.shot && !live.some(o=>o.track),'convergence');
      const join = director.fixed ? 68.5 : 69;
      reach(join-.15);
      press('Space');
      reach(join+.15);
      draw(1/60);
      check(!splitSize && !grounded && Math.abs(vy-(JUMP_V-GRAVITY*.3))<.001,'merge interrupted jump');
      reach(69.7);
      draw(1/60);
      renderScene();
      check(!splitSize && camera.layers.mask===1 && $('divider').hidden &&
        camera.aspect===innerWidth/innerHeight && reflectionTracks.every(r=>!r.edges.visible) &&
        state==='playing' && power.shield && lane===1 && grounded && speed===46 &&
        !live.some(o=>HIT[o.type]),'Paradox merge');
      reach(71);
      draw(1/60);
      check(tier===18 && lane===1 && power.shield && drone.group.visible && !hunter.attack,'Pursuit handoff');
    }
    check(before===JSON.stringify(localStorage),'Paradox changed saves');
  };
  window.checkPursuit = () => {
    const before = JSON.stringify(localStorage);
    const reach = t => steps(Math.round((PARADOX_END+t-elapsed)/STEP));
    const move = l => { if (lane!==l) press(l>lane?'ArrowRight':'ArrowLeft'); };
    const begin = () => {
      startRound();
      draw(0);
      check(elapsed===PARADOX_END-2 && !hunter.attack && !hunter.charge && !hunter.hits && !hunter.pending &&
        !drone.group.visible && $('counter').hidden && !cuts.length,'Hunter restart');
      reach(1.4);
      draw(1/60);
      check(tier===18 && !splitSize && !tunnel && drone.group.visible && !$('counter').hidden &&
        !hunter.attack && !live.length && faults.length===5,'Hunter reveal');
      reach(4);
      draw(1/60);
      check(!director.shot && !hunter.attack.locked && drone.marker.visible &&
        !live.some(o=>o.type==='strike'),'tracking');
    };
    begin();
    move(1);
    reach(4.8);
    check(hunter.attack.target===1,'beam stopped tracking');
    reach(5.3);
    draw(1/60);
    renderScene();
    const frozen = elapsed, pose = drone.hull.position.clone();
    key('Escape'); tick(1);
    check(state==='paused' && elapsed===frozen && pose.equals(drone.hull.position),'Hunter pause');
    resume();
    press('Space');
    reach(6.4);
    check(state==='over' && hunter.attack.fired,'laser ignored target');
    begin();
    power.shield = true;
    reach(6.4);
    check(state==='playing' && !power.shield && invuln>0,'Hunter shield');
    reach(10.1);
    move(hunter.attack.escape);
    reach(15.1);
    check(state==='over' && hunter.attack.arm && hunter.attack.fired,'hammer missed');

    const dodge = (i,lead,collect=true) => {
      const [at,kind] = salvos[i];
      reach(at-lead);
      const a = hunter.attack;
      check(a && a.locked && !a.fired && a.target===lane && !director.shot,'lock '+i);
      const target = a.target;
      const safe = collect ? a.escape : -a.escape;
      check(safe!==target && live.filter(o=>o.unstable && o.x===a.escape*LANE).length===3 &&
        live.some(o=>o.type==='strike' && o.x===target*LANE),'lock geometry');
      move(safe);
      reach(at+.04);
      draw(1/60);
      check(state==='playing' && !invuln && a.target===target && a.fired && lane===safe &&
        drone.marker.position.x===target*LANE && drone.hammer.visible===(kind==='arm') &&
        drone.laser.visible===(kind!=='arm') && drone.extraMark.visible===(kind==='twin'),'dodge after lock '+at);
      reach(at+.45);
      if (salvos[i][2]) {
        reach(at+1.2);
        draw(1/60);
        check($('gravity').hidden && live.some(o=>o.type===salvos[i][2]),'late hint or missing follow-up');
        press(salvos[i][2]==='low' ? 'Space' : 'ArrowDown');
      }
    };
    const jumpGaps = () => {
      move(0);
      for (const [at] of pursuitBreaks.slice(0,2)) {
        reach(at-.35);
        draw(1/60);
        check(!$('jump-cue').hidden && panels.visible && !drone.hammer.visible && !hunter.attack,'gap cue');
        press('Space');
        reach(at+.55);
        check(state==='playing' && grounded && !rescueEnd,'missed gap');
      }
    };
    for (const mode of cameraModes) for (const lead of [1.08,.16]) {
      prefs.camera = mode;
      begin();
      for (let i=0;i<3;i++) dodge(i,lead);
      draw(1/60);
      check(hunter.pending && drone.reply.visible && hunter.charge===1 && shards===9,'auto-fire');
      if (mode==='Directed' && lead===.16) renderScene();
      jumpGaps();
      check(hunter.hits===1 && hunter.charge===1 && shards===19,'gold charged weapon');
      for (let i=3;i<6;i++) dodge(i,lead);
      move(0);
      reach(38);
      draw(1/60);
      check(state==='playing' && !hunter.attack && hunter.hits===2 && hunter.charge===5 &&
        shards===31 && Math.abs(score-dist-shards*25)<.001 && cuts.length===12 &&
        drone.joints.every(j=>!j.visible) && !drone.hammer.visible,'Hunter damage or score');
      for (let i=6;i<10;i++) dodge(i,lead);
      move(0);
      for (const [at,kind] of pursuitBreaks.slice(2)) {
        reach(at-.35);
        press(kind==='high' ? 'ArrowDown' : 'Space');
      }
      for (let i=10;i<salvos.length;i++) dodge(i,lead);
      reach(79.85);
      draw(1/60);
      check(!director.shot && !live.some(o=>HIT[o.type]),'Pursuit exit');
      invuln = 1;
      reach(80.1);
      draw(1/60);
      check(tier===19 && drone.group.visible && !$('counter').hidden && hunter.charge===0 && hunter.hits===6,
        'Last Stand lost Hunter progress');
    }
    begin();
    power.double = 8;
    dodge(0,.3);
    check(hunter.charge===3 && shards===3,'multiplier changed weapon charge');
    dodge(1,.3);
    dodge(2,.3);
    reach(19.1);
    check(state==='over' && falling,'walked across Pursuit break');
    for (const skip of [1,6]) {
      begin();
      for (let i=0;i<6;i++) {
        if (i===3) jumpGaps();
        dodge(i,.45,i>=skip);
        if (i!==2) move(0);
      }
      if (skip===6) { reach(35); move(1); }
      reach(37.5);
      check(state==='playing' && hunter.hits===(skip===1 ? 2 : 0) &&
        hunter.charge===(skip===1 ? 2 : 0),'recovery trail or minimum-charge path '+[skip,hunter.hits,hunter.charge,shards]);
    }
    check(before===JSON.stringify(localStorage),'Pursuit changed saves');
  };
  window.checkStand = () => {
    const before = JSON.stringify(localStorage);
    const reach = t => steps(Math.round((PURSUIT_END+t-elapsed)/STEP));
    const move = l => {
      for (let j=0;j<Math.abs(lane-l);j++) press(l>lane?'ArrowRight':'ArrowLeft');
    };
    function begin() {
      startRound();
      draw(0);
      check(elapsed===PURSUIT_END-2 && !hunter.attack && !finale.won && !finale.fired && !dawn.visible &&
        !rearDeck.visible && !lance.visible && player.geometry===geo.runner &&
        $('resolution').hidden && !document.body.classList.contains('cinema'),'finale reset');
      reach(2.15);
      draw(1/60);
      check(tier===19 && drone.group.visible && !live.length && !splitSize && !tunnel,'Last Stand entry');
    }
    function evade(i,perfect) {
      const [at] = standSalvos[i];
      reach(at-.96);
      draw(1/60);
      const a = hunter.attack;
      const panel = phantoms[0].panel;
      check(a?.locked && a.target===lane && (i!==1 || (panel && phantoms[0].tile.visible &&
        panel.x!==a.escape*LANE)),'combined lock');
      const safe = perfect || a.extra!==undefined ? a.escape : [-1,0,1].find(l=>l!==a.escape && l!==a.target);
      move(safe);
      if ((panel && panel.x===safe*LANE) || (!perfect && a.extra!==undefined)) {
        reach(at-.19);
        press('Space');
      }
      reach(at+.75);
      check(state==='playing' && !invuln && !hunter.attack,'final volley '+i);
      if (standSalvos[i][2]) {
        reach(at+1.2);
        press(standSalvos[i][2]==='low' ? 'Space' : 'ArrowDown');
      }
    }
    begin();
    reach(5.2);
    check(state==='over','first strike missed');
    for (const mode of cameraModes) for (const perfect of [true,false]) {
      prefs.camera = mode;
      begin();
      if (perfect) { hunter.hits=2; hunter.charge=5; }
      evade(0,perfect);
      reach(8.65);
      press('Space');
      evade(1,perfect);
      move(0);
      reach(21);
      draw(1/60);
      check(gravityTunnel.visible && !drone.group.visible && !live.length &&
        !phantoms[0].pose && !phantoms[0].panel && !hunter.attack,'vault not clear');
      function machines(vault) {
        for (const [at,kind,path] of standRows.filter(row=>inVault(row[0])===vault)) {
          reach(at-.35);
          draw(1/60);
          check((runnerWorld.y>10)===vault && track.visible!==vault && cuts.length===+vault,'ceiling bypass');
          move(path);
          if (kind==='low') press('Space');
          if (kind==='high') press('ArrowDown');
        }
      }
      machines(true);
      reach(53.8);
      draw(1/60);
      check(state==='playing' && core.visible && track.visible && !cuts.length &&
        !director.shot && !surface.position.y,'core reveal');
      for (let i=2;i<standSalvos.length;i++) {
        if (i===9) machines(false);
        evade(i,perfect);
      }
      reach(108.6);
      check(perfect ? hunter.hits===8 && hunter.charge===2 : !hunter.hits && !hunter.charge,
        'earned charge '+[hunter.hits,hunter.charge]);
      reach(111.85);
      check(hunter.charge===CAPACITY && !finale.fired && !live.length,'guaranteed charge');
      reach(112.7);
      draw(1/60);
      check(lance.visible && finale.fired && !finale.won && !hunter.charge,'final discharge');
      const points = score-dist;
      if (mode==='Directed' && perfect) {
        renderScene();
        const pose = camera.position.clone();
        key('Escape'); tick(.7);
        check(state==='paused' && !finale.won && camera.position.distanceTo(pose)<.001,'paused shot');
        resume();
      }
      reach(114.5);
      draw(1/60);
      check(finale.won && !drone.group.visible && !$('resolution').hidden &&
        player.geometry===geo.solar && Math.abs(score-dist-points-5000)<.001,'victory award');
      for (let i=0;i<=50;i++) {
        reach(114.8+i*.1);
        draw(.1);
        camera.updateMatrixWorld();
        const p = runnerWorld.clone().project(camera);
        check(Math.abs(p.x)<1 && Math.abs(p.y)<1 && Math.abs(p.z)<1 && !live.length,'orbit '+i);
        if (i===22) {
          const moving = mode==='Directed' && !director.fixed;
          check((camera.position.z<0)===moving && rearDeck.visible===moving &&
            dawn.visible && !eclipse.visible && $('resolution').classList.contains('infinite'),'sunrise');
          if (perfect) renderScene();
        }
      }
      reach(120.3);
      draw(1/60);
      check(tier===20 && !director.shot && !rearDeck.visible && camera.position.z>0 && !player.rotation.y &&
        !live.length && Math.abs(score-dist-points-5000)<.001,'duplicate victory or bad return');
      reach(124.4);
      draw(1/60);
      check(!loops.visible && $('resolution').hidden && !document.body.classList.contains('cinema') &&
        live.some(o=>HIT[o.type]) && state==='playing' && player.geometry===geo.solar,'endless handoff');
    }
    begin();
    check(before===JSON.stringify(localStorage),'Last Stand changed saves');
  };
  window.checkInfinity = (last=41) => {
    const before = JSON.stringify(localStorage);
    const reach = t => steps(Math.max(0,Math.ceil((t-elapsed-1e-8)/STEP)));
    const move = l => {
      for (let i=0;i<Math.abs(lane-l);i++) press(l>lane?'ArrowRight':'ArrowLeft');
    };
    startRound();
    const first = tier+1, seen = new Set();
    const opening = remix.sequence.join();
    let peak = 0, bosses = 0;
    for (let stage=first;stage<=last;stage++) {
      const start = INFINITY_AT+(stage-21)*LOOP_TIME;
      reach(start+.1);
      draw(.1);
      if (stage>21) check(!$('gravity').hidden,'missing Infinity entry hint '+stage);
      check(state==='playing' && tier===stage-1 && player.geometry===geo.solar && dawn.visible &&
        !$('telemetry').textContent.includes('undefined') && tierCol.isColor && Number.isFinite(tierCol.r) &&
        !cuts.some(c=>c.to<dist) && !rescueEnd && !falling,'stale stage '+stage);
      check((stage%10===0)===(remix.kind==='hunter') && !!tunnel===(remix.kind==='express'),
        'Infinity rotation '+stage);
      if (remix.kind==='hunter') bosses++;
      if (stage===24 && (_seed===5 || _seed===10)) {
        const type = _seed===5 ? 'overdrive' : 'rail';
        check(live.some(o=>o.type===type),'missing rare on recovery');
        move(0);
        reach(start+2.5);
        check(power[type]>0 && tunnel.entry-dist>speedAt(elapsed)*8,'rare before portal');
      }
      if (stage===21) {
        reach(start+3.25);
        draw(1/60);
        check(!live.length && !splitSize && !director.shot && $('resolution').hidden,'safe sunrise');
      }
      for (const [half,kind] of remix.sequence.entries()) {
        const at = start+half*15;
        reach(at+.1);
        if (half) {
          draw(1/60);
          check($('gravity').hidden && $('duel').hidden,'mid-stage hint reset '+stage);
        }
        check(remix.kind===kind && !hunter.attack && !phantoms[0].panel,'encounter cleanup '+stage);
        if (kind==='express') move(0);
        const {rows} = remix;
        for (const [i,[time,action,path]] of rows.entries()) {
          const lead = kind==='fault' && action!=='jump' ? .88 : .35;
          reach(at+time-lead);
          const gap = kind==='fault' ? faults[i] : null;
          const a = hunter.attack;
          if (!i || (a && a.extra!==undefined)) {
            draw(1/60);
            check((kind==='split')===!!splitSize && (kind==='hunter')===drone.group.visible &&
              (kind==='fault')===panels.visible && (kind==='echo')===phantoms[0].body.visible,
              'remix rendering '+kind+' '+stage);
            if (a?.extra!==undefined) check(drone.crown.visible && drone.extraMark.visible &&
              drone.extraBeam.visible && live.filter(o=>o.type==='strike').length===2,'double beam');
            const sample = a?.extra!==undefined ? 'twin' : kind;
            if (!seen.has(sample)) renderScene();
            seen.add(sample);
          }
          peak = Math.max(peak,live.length);
          check(!rescueEnd && (!invuln || kind==='express' && time<10) && !twinGravity,'unplanned protection '+stage+' '+time);
          if (a) {
            check(a.locked && a.escape!==a.target && a.extra!==a.escape,'blocked escape');
            move(a.escape);
          } else if (kind==='echo') {
            const safe = [-1,0,1].find(l=>!live.some(o=>HIT[o.type] && o.x===l*LANE));
            check(safe!==undefined,'unavoidable pulse');
            move(safe);
          } else if (kind==='split') {
            const common = [-1,0,1].filter(l=>!live.some(o=>o.type==='block' && o.x===l*LANE));
            check(common.length>0,'no shared lane');
            move(common.includes(0) ? 0 : common[0]);
          } else move(gap ? gap.path : path);
          if (action==='jump' || action==='low') press('Space');
          if (action==='high') press('ArrowDown');
          reach(at+time+.48);
          check(state==='playing' && !rescueEnd && (!invuln || kind==='express' && time<10),'unreachable '+[stage,kind,time,elapsed]);
        }
        reach(at+(remix.sequence.length===1 ? 29.92 : 14.92));
        draw(1/60);
        check(state==='playing' && !live.length && !splitSize && !hunter.pending && !hunter.attack &&
          !tunnel && speed===46 && !director.shot && !power.rail && !power.overdrive,'dirty exit '+stage+' '+kind);
        if (kind==='hunter') check(hunter.hits===2 && hunter.charge===5,'Hunter counterattack');
      }
    }
    check(peak<60 && (last-first<10 || (bosses && seen.size===7)),'encounter variety or leak '+[...seen]);
    startRound();
    draw(0);
    check(remix.sequence.join()===opening && !hunter.charge && !hunter.hits && !hunter.attack &&
      !splitSize && !$('counter').textContent.includes('undefined') && before===JSON.stringify(localStorage),
      'Infinity restart');
    reset();
    draw(0);
    check(!remix.kind && !live.length && !finale.won && !dawn.visible && !drone.group.visible &&
      player.geometry===geo.runner && !splitSize && !cuts.length,'Infinity leaked into ordinary run');
    return {first,last,peak,bosses,seen:[...seen]};
  };
  // Run the real course without skipping to a practice entry between
  // stages. Sample the next visible decision every 100 ms. No state
  // overrides, shields consumed or camera resets are allowed.
  window.checkContinuity = () => {
    startRound();
    const steer = target => {
      for (let i=0;i<Math.abs(target-lane);i++) press(target>lane ? 'ArrowRight' : 'ArrowLeft');
    };
    const jump = lead => { if (lead<.4 && lead>.25 && grounded) press('Space'); };
    function react() {
      if (duel.phase==='fight') return playIntercept();
      const f = flights[nextFlight], gap = faults[nextFault];
      if (f?.lit) {
        const lead = (f.centre-dist)/speed;
        jump(lead);
        if (lead<.18) steer(f.path);
        return;
      }
      if (gap && gap.kind!=='high' && (gap.centre-dist)/speed<1.12) {
        steer(gap.path);
        if (gap.kind==='jump') jump((gap.centre-dist)/speed);
        return;
      }
      if (hunter.attack?.locked && !hunter.attack.fired) return steer(hunter.attack.escape);
      if (tier===13 && (elapsed-REVERSAL_END)%30>2 && (elapsed-REVERSAL_END)%30<FORK)
        return steer(forkLane);
      const threats = live.filter(o=>HIT[o.type] && o.d>dist-3);
      const d = Math.min(...threats.map(o=>o.d)), lead = (d-dist)/speed;
      if (lead>.2 && lead<1.02) {
        const row = threats.filter(o=>o.d===d);
        const gold = live.find(o=>o.type==='shard' && Math.abs(o.d-d)<.1);
        const fork = row.some(o=>o.type==='high') && row.find(o=>o.type==='low');
        const target = tier===10 ? [lane,0,-1,1].find(l=>row.every(o=>Math.abs(l*LANE-o.x)>=1.45)) :
          gold ? gold.x/LANE : fork ? fork.x/LANE :
          [0,-1,1].find(l=>!row.some(o=>o.type==='block' && o.x===l*LANE));
        steer(target);
        const kind = row.find(o=>o.x===target*LANE)?.type;
        if (kind==='low' || kind==='charge') jump(lead);
        if (kind==='high' && lead<.4 && !slideTimer) press('ArrowDown');
      } else if (!threats.length) {
        const crossing = elapsed>STAGE_START[tier+1]-1.8 || elapsed<STAGE_START[tier]+2;
        const trail = live.find(o=>o.d>=dist && o.d<dist+30 && (o.unstable || (crossing && o.type==='shard')));
        if (trail) steer(trail.x/LANE);
      }
    }
    let boundaries = 0;
    for (let tick=1;elapsed<INFINITY_AT+3;tick++) {
      check(duel.time<120,'duel stalled');
      if (!(tick%12)) react();
      const stage = tier, previous = dist;
      update(STEP);
      check(state==='playing' && !invuln && !rescueEnd,'course interrupted at '+elapsed);
      const age = elapsed-STAGE_START[tier];
      if (tier>=10 && tier!==11 && tier<20 && age>=15 && age<15+STEP) {
        draw(1/60);
        check($('gravity').hidden && $('duel').hidden,'late stage help '+(tier+1));
      }
      if (stage!==tier) {
        draw(1/60);
        check(tier===stage+1 && Math.abs(dist-previous-speedAt(elapsed)*STEP)<.0001,'stage travel '+tier);
        if (tier===11) {
          check(duel.armed && !$('duel').hidden && !live.length,'missing duel');
        } else if (tier>11 && tier<20) {
          check(live.some(o=>o.type==='shard' && o.d>dist) && !live.some(o=>HIT[o.type]),
            'missing clear link at '+tier);
          check(!$('gravity').hidden || !$('duel').hidden,'missing entry lesson '+tier);
          check(kick<.1,'stage camera kick '+tier);
        }
        boundaries++;
      }
    }
    check(boundaries===11 && finale.won && tier===20,'sunrise handoff');
  };

  // These replays use the same palette and seed. Each starts its own
  // round, which resets the course and camera RNGs. Restore menu choices
  // changed by previous camera tests without rebuilding the WebGL context.
  const practicePrefs = {...prefs, music:saved.get('music',false)};
  window.checkPractice = ([phase,test]) => {
    Object.assign(prefs,practicePrefs);
    launchParams.set('phase',phase);
    launchParams.delete('music');
    return window[test]();
  };

  window.checkAnomaly = () => {
    const savedBefore = JSON.stringify(localStorage);
    check(prefs.music,'practice music override');
    key('Space',' ');
    check(FIXED_SEED && elapsed >= ANOMALY_AT-6 && elapsed < ANOMALY_AT-5 && tier === 9,'practice entry');
    steps(330);
    draw(1/60);
    check(director.shot && (Math.abs(camera.position.x)>.1)===!reducedMotion.matches,'crossing camera');
    const arc = director.shot.frames[1].orbit;
    check(!$('phase').hidden && $('warning').style.opacity === '1' &&
      eclipse.visible && !tunnel && !live.length,'warning and clear approach');
    steps(270);
    draw(1/60);
    renderScene();
    check(aperture.count === 5 && towers.every(({mesh})=>mesh.material.color.r < .02),
      'blackout and five gates');
    check(speed>speedAt(STAGE_START[6]) && speed<speedAt(STAGE_START[7]),'missing transition slowdown');
    const rotation = aperture.instanceMatrix.array[1];
    steps(6);
    draw(1/60);
    check((rotation === aperture.instanceMatrix.array[1]) === reducedMotion.matches,'gate motion');
    key('Escape');
    const frozen = elapsed, position = aperture.instanceMatrix.array[14];
    const eye = camera.position.clone(), orientation = camera.quaternion.clone();
    tick(.25);
    check(state === 'paused' && elapsed === frozen && aperture.instanceMatrix.array[14] === position,
      'crossing moved on pause');
    check(eye.equals(camera.position) && orientation.equals(camera.quaternion),'paused shot advanced');
    resume();
    key('ArrowLeft');
    key('Space',' ');
    check(lane === -1 && !grounded,'crossing controls');
    steps(185);
    draw(1/60);
    check(tier === 10 && $('telemetry').textContent.includes('STAGE 11') &&
      $('anomaly').style.opacity === '1' && speed === speedAt(elapsed) && speed < 41,'stage 11 reveal');
    steps(305);
    draw(1/60);
    check(state === 'playing' && $('phase').hidden && !aperture.visible && eclipse.visible &&
      !director.shot && recorded===0 && live.some(o=>o.d-dist>140 && HIT[o.type]) &&
      live.every(o=>o.d-dist>95),'handoff to First Contact');
    checkFirstContact();
    startRound();
    draw(1/60);
    check(tier === 9 && !eclipse.visible && !aperture.visible && $('phase').hidden &&
      towers.every(({mesh})=>mesh.material.color.r === 1),'replay restored skyline');
    steps(330);
    check(director.shot.frames[1].orbit===arc,'practice replay changed camera path');
    check(JSON.stringify(localStorage) === savedBefore,'practice changed save');
  };
  function checkTunnels() {
    reset();
    nextRow = Infinity;
    const rng = tunnelRandom, hazards = random.snapshot();
    tunnelRandom = () => .99;
    tier = 2;
    elapsed = STAGE_START[tier];
    check(!planTunnel(), 'tunnel forced on every stage');
    // Exercise the longest tunnel at the latest legal entry on every tier.
    tier = elapsed = 0;
    let roll = 0;
    tunnelRandom = () => roll++%3 ? .9999 : 0;
    let visited = 0, repeats = 0, previous = null;
    const starts = [0,25,50,75,100,125,170,195,220,245,275,335,395,455,515,585,655,725,795,875];
    check(tierColors.length===starts.length && INFINITY_AT===995 &&
      starts.every((at,i)=>STAGE_START[i]===at),'stage lengths or colours');
    const speeds = [14,20.8,27.6,34.4,36,37.6,40.8,42,43.2,44.4];
    speeds.forEach((pace,i) => {
      check(speedAt(starts[i])===pace,'entry speed at stage '+(i+1));
      if (i) check(Math.abs(speedAt(starts[i]-STEP)-pace)<.003,'speed jump at stage '+(i+1));
    });
    while (elapsed < INFINITY_AT+8*LOOP_TIME) {
      if (duel.phase==='fight') playIntercept();
      check(state==='playing' && duel.time<120,'tunnel replay interrupted');
      invuln = 1; // Isolate tunnel scheduling from encounter collisions.
      if (fracturing() || (elapsed>=FAULT_END && elapsed<FREEFALL_END)) power.shield = true;
      const stage = tier, before = tunnel;
      update(STEP);
      if (stage !== tier) {
        check(!before, 'tunnel still present at stage change');
        check(tier === stage+1 && Math.abs(elapsed-(starts[tier] ?? INFINITY_AT+(tier-INFINITY_TIER)*LOOP_TIME)) <= STEP+.00001,'wrong stage timing');
      }
      if (elapsed>=ANOMALY_AT && elapsed<OPEN_AT) check(!tunnel,'regular tunnel during encounter');
      if (!tunnel) continue;
      check(tier >= 2, 'early tunnel');
      if (dist < tunnel.entry || dist >= tunnel.exit) continue;
      const start = starts[tier] ?? remix.start, end = starts[tier+1] ?? start+LOOP_TIME;
      check(elapsed-start >= 6.98 && end-elapsed >= 3.99,'tunnel overlaps stage transition');
      if (previous === tunnel) continue;
      previous = tunnel;
      if (tier<INFINITY_TIER) visited |= 1 << tier;
      else repeats++;
    }
    check(visited === 0b1111111100 && repeats === 2, 'missing tunnel or endless repeat');
    check(random.snapshot() === hazards, 'tunnels changed the course RNG');
    tunnelRandom = rng;

    reset();
    nextRow = Infinity;
    tier = heat = 3;
    elapsed = STAGE_START[tier]+10;
    tunnel = {entry:100,exit:340};
    draw(0);
    check(portal.visible && !headlights.visible,'tunnel approach');
    // Sample both crossings at 60 Hz. The shadow follows the road while
    // exposure and headlights ease in time across different speeds.
    for (speed of [speedAt(STAGE_START[2]+8),speedAt(ANOMALY_AT+10)]) {
      let depth = 0;
      for (let i=-12;i<=60;i++) {
        dist = tunnel.entry + speed*i/60;
        const entering = tunnelDepth();
        dist = tunnel.exit - speed*i/60;
        check(Math.abs(entering-tunnelDepth()) < 1e-6,'asymmetric tunnel acoustics');
        check(entering >= depth && entering-depth < .03,'abrupt audio transition');
        depth = entering;
      }
      check(depth === 1,'incomplete tunnel acoustics');
      for (const entering of [true,false]) {
        let lamp = entering ? 0 : 1, fog = entering ? 176 : 108;
        for (let i=-30;i<=15;i++) {
          dist = (entering ? tunnel.entry : tunnel.exit) + speed*i/60;
          draw(0);
          const direction = entering ? 1 : -1;
          const change = direction*(beam.z-lamp), darken = direction*(fog-scene.fog.far);
          check(change >= 0 && change < .1 && darken >= 0 && darken < 6,'abrupt tunnel transition');
          check(portals.x === tunnel.entry-dist && portals.y === tunnel.exit-dist,'sliding road shadow');
          if (i === 0) check(beam.z > 0 && scene.fog.far > 108 && scene.fog.far < 176,'unlit threshold');
          lamp = beam.z;
          fog = scene.fog.far;
        }
        check(lamp === (entering ? 1 : 0) && fog === (entering ? 108 : 176),'incomplete tunnel fade');
      }
    }
    dist = 155;
    lane = 1;
    place('block',-1,dist+9);
    renderTick();
    check(liningMesh.visible && !skyline.visible && !trains.visible && headlights.visible &&
      track.material === nightRoad && beam.x === px && beam.z === 1, 'tunnel lighting');
    check(liningMesh.material.uniforms.lampCount.value===1 && lampColour[0].equals(signals.block) &&
      liningMesh.count <= liningMesh.instanceMatrix.count,
      'tunnel bounce light and bay capacity');
    const echo = liningMesh.material.uniforms.echo.value;
    const hasEcho = () => echo.r + echo.g + echo.b > 0;
    check(hasEcho() === !reducedMotion.matches && tunnelMotion.x === px,'tunnel steering or reduced motion');
    check(tunnelMotion.y === 0 && tunnelMotion.z === 0,'tunnel lighting at rest');
    const atlas = runway.material.map.image;
    const ctx = atlas.getContext('2d');
    const mask = (x,y) => ctx.getImageData(x*atlas.width/6.4,y*atlas.height/16,1,1).data;
    for (const x of [1.06,1.34,3.5]) {
      check(mask(x,4.6)[1] > 150 && mask(x,12.6)[1] > 150,'missing paired reflectors');
      check(mask(x,7)[1] === 0,'tunnel reflector has no dark interval');
    }
    check(mask(.44,5)[0] > 0 && mask(.44,5)[1] === 0,'tunnel flooded by lane glow');
    py = 2;
    draw(0);
    check(tunnelMotion.y === 1 && !tunnelMotion.z,'jump did not lift the tunnel light');
    py = 0;
    slideTimer = .5;
    draw(1/60);
    check(!tunnelMotion.y && tunnelMotion.z > 0 && tunnelMotion.z < 1,'abrupt slide lighting');
    slideTimer = 0;
    playerH = STAND_H;
    const frozen = dist;
    key('Escape');
    tick();
    check(state === 'paused' && dist === frozen && headlights.visible,'tunnel pause');
    resume();
    dist = 360;
    draw(0);
    check(track.material === nightRoad && portals.y === -20,'early cutoff of exit reflection');
    dist = 340+DECK_BACK+20;
    draw(0);
    check(!headlights.visible && skyline.visible && track.material === openRoad &&
      scene.fog.far === 176 && !haze.visible, 'daylight after exit');
    reset();
    draw(0);
    check(!tunnel && !liningMesh.visible && !remix.kind,'stale tunnel on restart');
  }
  // Measure actual transformed vertices, including the shield rim and visor.
  function checkClearance() {
    reset();
    nextRow = Infinity;
    tier = heat = 9;
    power.magnet = 9;
    const pickup = place('shield', 1, 40, .95);
    const shard = place('shard', -1, 42, .4);
    const bounds = new THREE.Box3();
    const objects = [player, shieldMesh, magnetRing, shell, satellites, pickup.mesh];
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
      check(satellites.count === 3, 'missing orbiting cubes');
      satellites.computeBoundingBox();
      for (const obj of objects) {
        if (!obj.visible) continue;
        bounds.setFromObject(obj,true);
        const floor = obj === pickup.mesh ? 0 : py;
        check(bounds.min.y > floor + .02, 'road clipping on ' + obj.type + ' frame ' + i);
        if (slideTimer && obj !== pickup.mesh)
          check(bounds.max.y < HIT.high[2], 'slide bar clipping on ' + obj.type);
      }
      const matrix = shardBatch.instanceMatrix.array;
      check(shardBatch.count === 1 && matrix[12] === Math.fround(shard.x) &&
        matrix[13] - .38 > .02, 'low shard placement');
    }
    reset();
  }
  window.checkAudio = async () => {
    const liveMixer = mixer;
    liveMixer.clear();
    prefs.music = true;
    liveMixer.prepare();
    await Promise.all([liveMixer.effectsReady,liveMixer.musicReady]);
    const clips = liveMixer.buffers;
    for (const name of [...Object.keys(EFFECT_GAIN),'wind',...Object.keys(MUSIC_SECONDS)]) {
      const clip = clips.get(name);
      check(clip && clip.duration > .05, 'missing clip '+name);
      const first = clip.getChannelData(0).subarray(0,clip.sampleRate*.03);
      check(first.some(v => Math.abs(v) > .01),'late attack '+name);
    }
    // Render the decoded clips through the real mixer. The offline clock stays
    // suspended until startRendering, so model the device state separately.
    async function render(play,interrupt,{drive=false, seconds=.6, unlocked=false} = {}) {
      const ctx = new OfflineAudioContext(2,seconds*48000,48000);
      let ready = unlocked;
      Object.defineProperty(ctx,'state',{get:()=>ready ? 'running' : 'suspended'});
      mixer = new SoundEngine(ctx);
      mixer.buffers = clips;
      mixer.effectsReady = liveMixer.effectsReady;
      mixer.musicReady = liveMixer.musicReady;
      mixer.ready = true;
      play();
      ready = true;
      mixer.flush();
      if (drive) mixer.drive();
      const pause = interrupt && ctx.suspend(.04);
      const result = ctx.startRendering();
      if (pause) {
        await pause;
        interrupt();
        await ctx.resume();
      }
      const output = await result;
      mixer.clear();
      return (from,to,channel=0) => output.getChannelData(channel).subarray(from*48000,to*48000)
        .reduce((peak,v)=>Math.max(peak,Math.abs(v)),0);
    }
    const pickup = () => grabPower('magnet',0,.8);
    const muted = await render(pickup,()=>{ toggleMute(); toggleMute(); },{drive:true});
    check(muted(0,.04) > .01 && muted(.07,.6) === 0,'muted mix leaked');
    const paused = await render(()=>{effect('jump'); pickup();},()=>show('paused'),{drive:true});
    check(paused(.07,.6) === 0,'paused mix leaked');
    prefs.effects = false;
    const music = await render(()=>{effect('crash');},()=>{
      check(mixer.voices.size === 1 && mixer.music,'music without effects');
      mixer.drive();
      check(mixer.voices.size === 1,'duplicate music');
    },{drive:true, seconds:30.2});
    check(music(0,30.2) < .4 && music(29.97,30) > .01 && music(30,30.08) > .01,'music loop');
    await render(()=>{},()=>{
      mixer.clear();
      check(Math.abs(mixer.musicOffset-.04) < .003,'lost music position');
      mixer.drive();
      check(mixer.music,'music did not resume');
      startRound();
      check(!mixer.music && mixer.musicOffset === 0,'music did not reset');
    },{drive:true});
    const quiet = await render(()=>{ elapsed = ANOMALY_AT-1; },()=>{
      const source = mixer.music.source;
      elapsed = ANOMALY_AT+2;
      mixer.drive();
      check(source!==mixer.music.source && mixer.music.name==='night' && !mixer.crossing &&
        mixer.voices.size===1 && !mixer.musicOffset,'Anomaly music handoff');
    },{drive:true});
    check(quiet(0,.03) === 0 && quiet(.3,.55) > .01,'music fade at anomaly');
    const night = await render(()=>{},()=>{
      const source = mixer.music.source;
      check(source.buffer===clips.get('night') && source.loopEnd-source.loopStart===60,'dark loop length');
      for (const [at,depth] of [[DUEL_AT+1,0],[DUEL_END+5,1],[PURSUIT_END+25,1],[INFINITY_AT-5,0]]) {
        elapsed = at;
        mixer.drive();
        check(mixer.music.source===source && mixer.depth===depth,'music or tunnel depth at '+at);
      }
    },{drive:true,seconds:60.2});
    check(night(59.97,60)>.01 && night(60,60.08)>.01 && night(0,60.2)<.4,'dark music loop');
    await render(()=>{
      mixer.drive();
      mixer.musicOffset = 42;
    },()=>{
      mixer.clear();
      check(Math.abs(mixer.musicOffset-42.04)<.003,'night resume used the daytime loop length');
      mixer.drive();
      check(mixer.music.name==='night','night resume');
      elapsed = INFINITY_AT+1;
      mixer.drive();
      check(mixer.music.name==='music' && !mixer.musicOffset && mixer.voices.size===1,'Infinity handoff');
    },{unlocked:true});
    elapsed = DUEL_AT-BATTLE_LEAD/2;
    duel.phase = 'impact';
    await render(()=>{},()=>{
      const course = mixer.music.source, battle = mixer.battle.source;
      check(mixer.battleMix>.49 && mixer.battleMix<.51 && mixer.voices.size===2 &&
        Math.abs(mixer.courseLevel.gain.value-Math.SQRT1_2)<.01,'poster crossfade');
      duel.phase = 'fight';
      elapsed = DUEL_AT;
      mixer.drive();
      check(mixer.battle.source===battle && mixer.battleMix===1,'restarted battle music');
      duel.phase = 'escape';
      duel.exit = 2.7;
      mixer.drive();
      check(mixer.battleMix>.49 && mixer.battleMix<.51,'retreat crossfade');
      resetDuel();
      mixer.drive();
      check(mixer.music.source===course && !mixer.battle && mixer.voices.size===1,'lost course music');
    },{drive:true});
    duel.phase = 'fight';
    duel.time = 63;
    const battle = await render(()=>{},()=>{
      check(mixer.courseLevel.gain.value<.001 && mixer.battle.source.loopEnd===64.15,'battle mix');
      mixer.clear();
      check(!mixer.battle && !mixer.voices.size,'battle voice survived pause');
      mixer.drive();
      check(mixer.battle && mixer.voices.size===2 && mixer.courseLevel.gain.value<.001,'battle resume');
    },{drive:true,seconds:63.7});
    check(battle(63.4,63.44)>.01 && battle(63.46,63.54)>.01 && battle(0,63.7)<.4,'battle loop');
    resetDuel();
    elapsed = 0;
    // Probe the music path with a single high frequency. The same source
    // should lose treble on the way in and recover it on the way out.
    tunnel = {entry:100,exit:340};
    speed = 40;
    async function treble(from,to) {
      return render(()=>{
        const tone = mixer.ctx.createBuffer(1,48000,48000);
        const data = tone.getChannelData(0);
        for (let i=0;i<data.length;i++) data[i] = .2*Math.sin(2*Math.PI*7000*i/48000);
        mixer.buffers = new Map(clips).set('music',tone).set('night',tone);
        dist = from;
      },()=>{
        const source = mixer.music.source;
        dist = to;
        mixer.drive();
        check(source === mixer.music.source,'music restarted at portal');
      },{drive:true});
    }
    const entering = await treble(80,170), leaving = await treble(270,360);
    check(entering(.02,.04) > .01 && entering(.32,.52) < .003,'tunnel treble not filtered');
    check(leaving(.02,.04) < .003 && leaving(.32,.52) > .04,'treble missing after exit');
    elapsed = ANOMALY_AT+6;
    const darkTunnel = await treble(80,170);
    check(darkTunnel(.02,.04)>.01 && darkTunnel(.32,.52)<.003,'night track bypassed filter');
    elapsed = 0;
    prefs.music = false;
    const silent = await render(()=>{pickup();effect('crash');cue(0);});
    check(silent(0,.6) === 0,'effects disabled');
    prefs.effects = true;
    // An isolated impulse distinguishes genuine reflections from the tail
    // of an action clip. Its first two reflections favour opposite walls.
    const impulse = () => {
      const pulse = mixer.ctx.createBuffer(1,480,48000);
      pulse.getChannelData(0)[0] = .5;
      mixer.buffers = new Map(clips).set('jump',pulse);
      mixer.updateSpace();
      effect('jump');
    };
    dist = 180;
    const echo = await render(impulse);
    check(echo(0,.02) > .05 && echo(.05,.08) > .005 && echo(.05,.08) > echo(.05,.08,1) &&
      echo(.09,.12,1) > echo(.09,.12) && echo(.4,.6) < .0001,'tunnel echo timing or stereo');
    const cut = await render(impulse,()=>show('paused'));
    check(cut(.055,.6) === 0,'echo after pause');
    show('playing');
    tunnel = null;
    const dry = await render(impulse);
    check(dry(0,.02) > .05 && dry(.05,.6) === 0,'echo outside tunnel');
    const transition = await render(()=>{ elapsed=ANOMALY_AT-4.5; },()=>{
      const first = mixer.crossing;
      mixer.drive();
      check(first && first===mixer.crossing && !mixer.music,'duplicate transition or music setting ignored');
      mixer.clear();
      elapsed = ANOMALY_AT;
      mixer.drive();
      check(mixer.crossing && mixer.crossing!==first,'transition lost on resume');
    },{drive:true});
    check(transition(0,.04)>.01 && transition(.12,.24)>.08,'transition did not seek to impact');
    // Run actual simulation ticks with the audio clock held for unlock.
    // Each gate and each sliding machine should enqueue exactly one cue.
    await render(()=>{
      startRound();
      tier = 9;
      elapsed = ANOMALY_AT-5;
      nextRow = Infinity;
      steps(6*120);
      const rings = mixer.pending.filter(v=>v.name==='ring');
      check(rings.length===5 && rings.every((v,i)=>!i || v.rate>rings[i-1].rate),'ring pass sequence');
      const wall = place('block',0,dist+25);
      wall.shift = {from:0,to:-LANE,start:dist+1,end:dist+8};
      steps(30);
      const shifts = mixer.pending.filter(v=>v.name==='shift');
      check(shifts.length===1 && shifts[0].pan[0]===0 && shifts[0].pan[1]<0,'switch cue or direction');
      place('block',1,dist+.1).x = 1.6;
      steps(3);
      check(mixer.pending.filter(v=>v.name==='graze' && v.pan>0).length===1,'near miss cue');
      startRound();
    });
    for (const side of [-1,1]) {
      const sweep = await render(()=>effect('shift',1,[side*.8,0]));
      const ch = side>0 ? 1 : 0;
      check(sweep(.008,.038,ch)>2*sweep(.008,.038,1-ch) &&
        Math.abs(sweep(.20,.25,0)-sweep(.20,.25,1))<.001,'switch pan did not follow machine');
    }
    speed = 14;
    const wind = await render(()=>{},()=>{
      check(mixer.voices.size === 1 && mixer.wind,'wind without music');
      const initial = mixer.wind.rate;
      speed = 46;
      mixer.drive();
      check(mixer.wind.rate > initial,'wind speed unchanged');
    },{drive:true});
    check(wind(.3,.6) > .01,'missing wind');
    // Unlike action cues, the train opens quietly and swells into the pass.
    check(Math.abs(clips.get('train').duration-5)<.01,'missing train pass');
    for (const side of [-1,1]) {
      const velocity = side < 0 ? 22 : 65;
      const rate = Math.sqrt(velocity/33);
      const track = side < 0 ? 0 : 1;
      const pass = await render(()=>{
        mixer.trainPass(side,-2.49*velocity/rate,velocity);
        mixer.trainPass(side,-2.48*velocity/rate,velocity);
        check(mixer.voices.size === 1,'train retriggered per frame');
      },null,{unlocked:true,seconds:6.2});
      const peak = (a,b,ch=track) => pass(a/rate,b/rate,ch);
      const close = peak(2.2,2.8);
      check(close > .08 && close > peak(2.2,2.8,1-track)*3,'train stereo direction');
      check(close > 4*peak(0,.5) && close > 3*peak(4.5,5),'train approach and departure');
      for (let i=1;i<24;i++)
        check(peak(i/5,(i+1)/5) > .001,'gap in train pass');
    }
    // Put both trains alongside the cube and resume mid-pass.
    const alongside = 142/22;
    const crossing = await render(()=>{
      show('playing');
      drawTransit(344+104-19*alongside,alongside);
      check(mixer.passes.size === (reducedMotion.matches ? 0 : 2),'train visibility and sound');
    },()=>{
      show('paused');
      check(!mixer.passes.size,'train survived pause');
    },{unlocked:true});
    check((crossing(.015,.04) > .01) === !reducedMotion.matches,'mid-pass audio seek');
    check(crossing(.07,.6) === 0,'train leaked after pause');
    const muffled = await render(()=>mixer.trainPass(-1,0,22),()=>{
      mixer.trainPass(-1,1,22,0);
      check(mixer.voices.size === 1,'train restarted at tunnel entrance');
    },{unlocked:true});
    check(muffled(.05,.075) > .01 && muffled(.28,.5) < .001,'train did not fade behind tunnel walls');
    const chime = await render(pickup);
    check(chime(0,.035) > .01 && chime(.15,.3) > .01,'missing pickup');
    const impact = await render(()=>{startRound(); crash();});
    check(impact(.01,.04) > .01 && impact(.35,.55) > .01,'missing crash');
    const restart = await render(()=>{startRound(); crash();},startRound,{seconds:1.6});
    check(restart(.08,.35) > .01 && restart(.95,1.6) === 0,'restart cue or crash tail');
    const left = await render(()=>effect('lane',1,-.55));
    check(left(.01,.14,0) > 1.5*left(.01,.14,1),'lane stereo position');
    const expired = await render(()=>{
      effect('crash');
      mixer.pending[0].expiry = 0;
    });
    check(expired(.08,.6) === 0,'stale audio after device interruption');
    const burst = await render(()=>{
      for (let i=0; i<20; i++) effect('shard');
      check(mixer.pending.length === 8,'bounded unlock queue');
    },()=>{
      check(mixer.voices.size === 1,'duplicate simultaneous shards');
    });
    check(burst(0,.04) > .01 && burst(0,.6) < .15,'shard burst clipping');
    await render(()=>{
      startRound();
      nextRow = Infinity;
      press('ArrowDown');
      simulate(STEP);
      press('Space');
      simulate(STEP);
      check(!mixer.pending.some(v=>v.name === 'slide'),'slide continued into jump');
      press('ArrowDown');
      simulate(STEP);
      check(!mixer.pending.some(v=>v.name === 'jump'),'jump continued into fast drop');
      check(mixer.pending.some(v=>v.name === 'dive'),'missing fast drop');
      _pressed.clear();
      loseFocus();
      check(!mixer.pending.length,'pending effects after blur');
    });
    mixer = liveMixer;
  };
  window.checkSeed = () => {
    check(FIXED_SEED && best === null && !_muted, 'invalid save ignored');
    const savedBefore = JSON.stringify(localStorage);
    function course(ahead) {
      startRound();
      // Advance the track clock without collisions through all pattern tiers.
      while (nextRow < 1200) {
        elapsed += STEP;
        speed = speedAt(elapsed);
        dist += speed*STEP;
        while (nextRow < 1200 && nextRow-dist < ahead) spawnPattern(nextRow);
      }
      return JSON.stringify(live.map(o => [o.type,o.d,o.x,o.y]));
    }
    const first = course(SPAWN_AHEAD);
    score = 9000;
    crash();
    check(first === course(SPAWN_AHEAD), 'seed replay on restart');
    check(first === course(95), 'longer view changed seeded course');
    function tunnels() {
      startRound();
      nextRow = Infinity;
      const entries = [];
      while (elapsed < ANOMALY_AT+50) {
        invuln = 1;
        update(STEP);
        if (tunnel && tunnel.entry !== entries.at(-1)) entries.push(tunnel.entry);
      }
      return entries.join(',');
    }
    const route = tunnels();
    check(route && route === tunnels(), 'seeded tunnels changed on restart');
    check(JSON.stringify(localStorage) === savedBefore, 'seeded run changed save');
  };
  window.checkLayout = () => {
    reset();
    nextRow = Infinity;
    lane = 1;
    px = LANE;
    director.x = px * .55;
    score = 12345678;
    dist = 1234567;
    $('best').textContent = formatScore(score);
    $('shards').textContent = '12345 shards';
    Object.assign(power,{ shield:true, magnet:1.8, double:10 });
    renderTick();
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
    const shade = rect($('hud'));
    check(shade.left === 0 && shade.right === innerWidth, 'HUD shade cut off at '+innerWidth);
    check(rect($('readouts')).width <= 1500,'uncapped HUD text');
    const fields = [...$('readouts').children].filter(el => el.offsetWidth).map(rect).sort((a,b) => a.left-b.left);
    for (let i = 1; i < fields.length; i++)
      check(fields[i-1].right <= fields[i].left, 'HUD overlap at ' + innerWidth);
    for (const el of [...$('readouts').children,...$('powers').querySelectorAll('div:not([hidden])')]) inside(el);
    check($('p-double').querySelector('small').textContent === '10s' &&
      $('p-magnet').querySelector('small').textContent === '2s','power countdowns');
    const chips = [...$('powers').querySelectorAll('div:not([hidden])')].map(rect);
    check(chips.every(r => r.height === chips[0].height && r.top === chips[0].top), 'power chip alignment');
    for (const mesh of [...Object.values(obstacles),scanner,rollers,pistons,shardBatch,satellites])
      check(!mesh.visible && mesh.count === 0,'clear hazards and pickups on restart');
    check(pools.count === 1 && gantries.count === gateLights.count,'runner light and gate lamps after restart');
    key('Escape');
    const frames = renderer.info.render.frame;
    renderTick();
    check(renderer.info.render.frame === frames, 'paused rendering');
    inside($('paused').firstElementChild);
    show('over');
    inside($('over').firstElementChild);
    for (const el of $('over').querySelectorAll('h1,dt,dd,button')) inside(el);
    check(rect($('over').querySelector('header')).bottom < rect($('over').querySelector('footer')).top,
      'wipeout overlap at '+innerWidth);
    show('title');
    // Read the settled layout even when Chromium has started the menu transition.
    for (const animation of $('title').getAnimations({subtree:true})) {
      if (animation instanceof CSSTransition) animation.finish();
    }
    const heading = rect($('title').querySelector('h1 svg')), footer = rect($('title').querySelector('footer'));
    check(heading.width > 0 && heading.left >= 0 && heading.right <= innerWidth && heading.bottom < footer.top &&
      footer.bottom <= innerHeight, 'title overlap at ' + innerWidth);
    openSettings();
    inside($('settings').firstElementChild);
    if (innerHeight >= 280 && innerWidth >= 540) {
      inside($('stats'));
      inside($('settings').querySelector('.actions'));
    }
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
    const magnet = place('magnet',0,dist,.95);
    place('double',0,dist,.95);
    place('shard',-1,dist+5,.8);
    steps(50);
    check(shards === 1 && score > 60 && score < 65, 'magnet and double collection');
    check(!live.length && !magnet.mesh.visible, 'collected items still active');
    check(place('magnet',0,dist,.95).mesh === magnet.mesh, 'magnet mesh not reused');
    invuln = 0;
    const fatal = place('block',0,dist);
    steps(1);
    check(state === 'over' && live.length === 1 && live[0] === fatal && !magnet.mesh.visible,
      'pickup cleanup on the same tick as a crash');
    director.x = 1;
    const previousVoices = [...mixer.voices];
    startRound();
    check(!director.x && waveT === 1 && previousVoices.every(voice => !mixer.voices.has(voice)) && !power.magnet && !power.double &&
      !$('banner').classList.contains('flash') && !$('score').getAnimations().length, 'round cleanup');
    checkVisor();
    checkScenery();
    checkTunnels();
    checkClearance();
    checkRares();
    checkDirector();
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
    check(reducedMotion.matches ? camera.position.x === director.x : camera.position.x !== director.x,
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
      elapsed = ANOMALY_AT+10;
      place(type, 0, 8);
      if (type === 'block') key('ArrowRight');
      else key(type === 'low' ? 'ArrowUp' : 'ArrowDown');
      steps(30);
      check(state === 'playing' && speed === speedAt(elapsed) && tier === 10, 'avoid ' + type);
    }
    for (let i = 0; i < 250; i++) {
      reset();
      elapsed = ANOMALY_AT-10;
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
    elapsed = DUEL_AT+30;
    place('block', 0, 3);
    steps(15);
    check(state === 'over', 'max-speed collision');
    checkWipeout();
    checkCrashShots();
    const previousShot = wreck.shot;
    startRound();
    score = 1234;
    crash();
    check(wreck.shot !== previousShot,'restart repeated camera');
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
    // A shielded collision must remove the bar and both of its supports.
    power.shield = true;
    place('high',0,.1);
    tick();
    check(invuln > 0 && !obstacles.high.count && !pistons.count &&
      pools.count === 1 && shadows.count === 1,'stale press after shield');
    reset();
    for (let i=0;i<8;i++) draw(.02);
    check(pCount===(reducedMotion.matches ? 8 : 9),'exhaust particle density');
    emit(0,1,0,'cyan',40,6);
    check(pCount===(reducedMotion.matches ? 48 : 54),'burst particle density');
    reset();
    emit(0,1,0,'red',4,0,0,.01);
    emit(2,1,0,'cyan',3,0,0,.2);
    updateParticles(0);
    const colors = particles.geometry.attributes.color;
    const initialVersion = colors.version;
    updateParticles(.02);
    check(pCount === 3 && pPos[0] === 2 && particles.geometry.drawRange.count === 3 &&
      colors.version===initialVersion+1,
      'expired particles left gaps');
    updateParticles(.01);
    check(colors.version===initialVersion+1,'uploaded unchanged particle colours');
    updateParticles(.25);
    check(!particles.visible && !particles.geometry.drawRange.count,'expired particle batch');
    nextRow = Infinity;
    for (let i = 0; i < 24; i++) place('shard', i % 3 - 1, 4 + i * 2, .8);
    for (let i = 0; i < 6; i++) {
      const type = ['high','block','low'][i%3];
      for (const lane of [-1,0,1]) if (type !== 'block' || lane) place(type,lane,11+16*i);
    }
    renderer.info.autoReset = false;
    renderer.info.reset();
    // Measure the two views separately so the reflection cannot hide
    // a duplicate particle batch or runaway draw calls in the main view.
    const originalRender = renderer.render;
    let reflectedCalls = 0, reflectedPoints = 0, reusedTransforms = false;
    renderer.render = function(world,view) {
      if (world===scene && view===camera) reusedTransforms = !scene.matrixWorldAutoUpdate;
      if (view!==roadView) return originalRender.call(this,world,view);
      check(this.getRenderTarget()===reflectedRoad && !track.visible && !ground.visible,
        'reflection includes its own receiver');
      const {calls,points} = this.info.render;
      originalRender.call(this,world,view);
      reflectedCalls += this.info.render.calls-calls;
      reflectedPoints += this.info.render.points-points;
    };
    try { renderTick(); } finally { renderer.render = originalRender; }
    const canvas = renderer.domElement;
    check(reusedTransforms && scene.matrixWorldAutoUpdate,'world transforms recomputed or left frozen');
    check(reflectedCalls>0 && reflectedPoints===500+pCount && track.visible && ground.visible &&
      !renderer.getRenderTarget() && reflectedRoad.width===canvas.width && reflectedRoad.height===canvas.height,
      'missing reflection or unrestored render state');
    for (const x of [-LANE,0,LANE]) {
      const point = new THREE.Vector3(x,0,-8);
      const a = point.clone().project(camera), b = point.project(roadView);
      const u = 1+(a.x+1)*.5*canvas.width*mirrorStep.x;
      const v = (a.y+1)*.5*canvas.height*mirrorStep.y;
      check(Math.abs(u-(b.x+1)*.5)<1e-5 && Math.abs(v-(b.y+1)*.5)<1e-5,'road reflection drifted');
    }
    check(canvas.clientWidth === innerWidth && canvas.clientHeight === innerHeight, 'canvas fit');
    check(!renderer.getContext().isContextLost(), 'WebGL context');
    check(shardBatch.count === 24, 'shards batched');
    check(shadows.count === 1+live.filter(o=>o.d-dist < 48).length,'nearby shadow batching');
    check(obstacles.high.count === 6 &&
      obstacles.low.count === 6 && obstacles.block.count === 4,'obstacle batch sizes');
    check(scanner.count === 4 && rollers.count === 6 && pistons.count === 42 &&
      pools.count === 17,'moving parts and road lighting');
    check(gantries.count === gateLights.count && gantries.count >= 2,'press supports');
    check(gantries.instanceMatrix === gateLights.instanceMatrix,'duplicate gantry transforms');
    const bar = new THREE.Matrix4();
    obstacles.high.getMatrixAt(0,bar);
    check(Math.abs(bar.elements[12]+LANE) < .00001,'bar lane');
    check(bar.elements[13] === 1.25 && Math.abs(bar.elements[14]-(dist-11)) < .00001,'bar height and depth');
    const press = obstacles.high.geometry;
    const tips = new Set(), vertex = new THREE.Vector3();
    for (let i=0;i<press.attributes.position.count;i++) {
      vertex.fromBufferAttribute(press.attributes.position,i).applyMatrix4(bar);
      if (Math.abs(vertex.y-5.125)<.00001) tips.add(Math.sign(vertex.x+LANE));
    }
    check(tips.has(-1) && tips.has(1),'both cables reach the gantry');
    check(press.attributes.position.count < press.index.count*.65,'unshared press vertices');
    check(renderer.info.render.points-reflectedPoints===500+pCount && pCount<10,'unused trail slots drawn');
    // The truss spans add one instanced draw to each view.
    check(renderer.info.render.calls-reflectedCalls <= (DARK ? 44 : 28), 'dense track draw call budget');
    const colours = pools.instanceColor.version;
    draw(0);
    check(pools.instanceColor.version === colours, 'unchanged road lighting reuploaded');
    const signal = new THREE.Color();
    pools.getColorAt(1,signal);
    check(signal.getHex() === signals.high.getHex(),'press light colour');
    const positions = () => [scanner.instanceMatrix.array[12], rollers.instanceMatrix.array[5],
      pistons.instanceMatrix.array[13]];
    const initial = positions();
    const fixed = obstacles.high.instanceMatrix.array.slice();
    for (let i=0; i<24; i++) {
      draw(1/60);
      for (let j=0; j<pistons.count; j++) {
        const y = pistons.instanceMatrix.array[16*j+13];
        check(y-.11 >= HIT.high[2]-.00001 && y+.11 <= HIT.high[3], 'piston leaves bar hit box');
      }
    }
    check(positions().every((v,i) => (v === initial[i]) === reducedMotion.matches),
      'machine animation and reduced motion');
    check(fixed.every((v,i)=>v === obstacles.high.instanceMatrix.array[i]), 'animated bar shifted collision surface');
    check(trains.visible !== reducedMotion.matches,'train motion preference');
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
    const views = {landscape:[1260,540,false], portrait:[420,720,true]};
    const selected = process.env.TEST_VIEW;
    if (selected && !Object.hasOwn(views,selected)) throw Error('TEST_VIEW must be landscape or portrait');
    for (const name of selected ? [selected] : Object.keys(views)) {
      const [width,height,light] = views[name];
      console.time(name);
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
      await page.emulateMedia({ reducedMotion:'no-preference' });
      await page.setViewportSize(light ? {width:375,height:801} : {width:960,height:540});
      await page.evaluate(async () => {
        await new Promise(requestAnimationFrame);
        window.checkEdgeBlur();
      });

      if (light) {
        await page.evaluate(() => {
          localStorage.setItem('omarchy-game:hyperlane:best', '{}');
          localStorage.setItem('omarchy-game:hyperlane:muted', '"false"');
        });
        await page.goto(pathToFileURL(file).href + '#seed=42&palette=null');
        await page.reload();
        await page.evaluate(() => window.checkSeed());
      }
      await page.emulateMedia({ reducedMotion:light ? 'reduce' : 'no-preference' });
      await page.goto(url + '&seed=45&phase=anomaly&music=1');
      await page.reload();
      await page.evaluate(() => window.checkAnomaly());
      await page.evaluate(() => window.checkContinuity());
      for (const test of [
        ['intercept','checkIntercept'], ['reversal','checkReversal'], ['polarity','checkPolarity'],
        ['fault','checkFaultLine'], ['freefall','checkFreefall'], ['reflection','checkReflection'],
        ['paradox','checkParadox'], ['pursuit','checkPursuit'], ['stand','checkStand'], ['infinity','checkInfinity'],
      ]) {
        if (!light && test[0]==='freefall') {
          await page.setViewportSize({width:1000,height:560});
          await page.evaluate(() => new Promise(requestAnimationFrame));
        }
        const result = await page.evaluate(test => window.checkPractice(test),test);
        if (result) console.log(result);
      }
      await page.goto(url + '&seed=3&phase=infinity&stage=1000');
      await page.reload();
      await page.evaluate(() => window.checkInfinity(1002));
      if (!light) for (const seed of [5,10]) {
        await page.goto(url + '&seed='+seed+'&phase=infinity&stage=24');
        await page.reload();
        await page.evaluate(() => window.checkInfinity(24));
      }
      await page.close();
      console.timeEnd(name);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
