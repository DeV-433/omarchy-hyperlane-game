<p align="center"><img src="icon.svg" width="128" alt="Hyperlane icon"></p>

# Hyperlane v1.7.0

A neon endless runner for [Omarchy](https://omarchy.org)'s **Game Vibes**. Pilot a little armoured cube along a three-lane expressway between two elevated train lines. Dodge the sentinels, jump the rollers, slide under the presses and collect shards as the city speeds past.

It's one HTML file built with three.js. It picks up your desktop theme's colours, and it remembers your best score.

![Hyperlane gameplay](screenshot.png)

---

## Install

### On Omarchy

**From the menu:** open the Omarchy menu, go to **Install → Gaming → Game Vibes**, and paste this repository's URL:

```
https://github.com/DeV-433/omarchy-hyperlane-game
```

**Or from a terminal:**

```bash
omarchy games vibes install https://github.com/DeV-433/omarchy-hyperlane-game
```

Then open **Game Vibes** from the app launcher (<kbd>Super</kbd> + <kbd>Space</kbd>) and pick **Hyperlane**. The game is installed to `~/Games/vibes/hyperlane/`.

**To update** to the latest version, run the same install command again.

**To uninstall**, delete the folder:

```bash
rm -rf ~/Games/vibes/hyperlane
```

### Anywhere else

Hyperlane also runs in any modern browser with WebGL:

1. Download [`index.html`](index.html), or clone the repository:
   ```bash
   git clone https://github.com/DeV-433/omarchy-hyperlane-game
   ```
2. Put a copy of three.js 0.180 (`three.min.js`, the build Game Vibes ships with its bloom passes) in the folder *above* the game, since the game loads `../three.min.js`.
3. Open `index.html` in your browser.

Everything runs offline; nothing is fetched from the internet. Outside Omarchy the game uses its built-in colours instead of your theme.

---

## Display and performance

The camera keeps all three lanes in view and rises on narrow portrait screens. On ultrawides, the score and best stay near the track. The 3D scene uses up to 3.69 million pixels (2560 × 1440 at 16:9), so very large displays may look softer. Text stays at the display’s native resolution.

The road stretches 170 metres ahead. Three rows of towers line each side, with lit offices, neon rooflines and antenna beacons. The game skips buildings outside the camera view and draws each of the four skyline batches from front to back so the GPU can skip hidden windows.

From stage 3, the road sometimes runs through a dark tunnel. The cube’s headlights follow lane changes and reach farther when you jump. The broad lane glow fades into pairs of reflectors along the floor. A glint climbs the ribs on either side, brighter on the side you steer toward. Jump to carry it overhead or slide to keep it low. Sentinels cast red light on the walls, rollers cast amber and presses cast violet. You’ll always be back in the open at least four seconds before the next stage. In Infinity, tunnels return on Express stages.

Hyperlane batches obstacles, shards and orbiting cubes by type and draws only live particles. Each press and its suspension cables share one mesh. Gate lights share their support frames’ transforms. Shards in each trail share a rotation calculation. Soft contact shadows share one draw call. The wind runs in WebGL alongside the track. Dark themes combine bloom with the final colour conversion to save a full-screen rendering pass.

The game prepares shaders and textures on the title screen to reduce stutters when you start a run or crash for the first time.

Dark themes use OLED-friendly defaults. The background is black, bloom is softer, and the HUD and menu text shift a few pixels over three minutes. Reduced motion disables that shift. Menus dim after 45 seconds. To keep the original dark theme background and brightness, open `index.html#oled=0` or append `&oled=0` to an existing URL fragment. Light themes keep their own palette.

Press <kbd>C</kbd> or choose **Settings** to change music, sound effects, camera, motion effects and graphics quality. Dark themes also offer bloom and OLED controls. Music starts off. **Mute all** (M) silences both channels without changing their individual settings. System reduced motion takes priority. High, Medium and Low use 100%, 80% and 60% of the capped render dimensions. Quality stays at your selection. <kbd>F3</kbd> shows rendered frames per second, which drop to zero when the scene is frozen.

### Camera

Choose **Camera** in Settings with <kbd>C</kbd>. Use Left or Right to cycle views.

| Mode | What you see |
|---|---|
| **Directed** (default) | The chase camera can move to a new angle during a clear stretch. At the Anomaly crossing it arcs out over the city, drops towards the road through the rings and settles behind the cube before First Contact. In Reversal the camera rolls 180° with the cube. Paradox banks the amber view while the road turns. Pursuit pulls back for the Hunter’s approach. Last Stand follows the final shot and swings around the cube for sunrise. |
| **Chase** | The familiar lane and jump tracking, speed zoom, impacts and crash shots. Skips scripted angles. |
| **Fixed** | A centred view with a steady field of view. Steering, jumping and impacts leave the camera still. It follows transfers to the train and ceiling with a steady horizon. |

**Fixed** keeps the world animated. Turning **Motion effects** off or enabling system reduced motion also disables scripted angles and selects a steady view. Your preferred camera mode returns when motion is enabled again.

To compare views, open `index.html#seed=45&phase=anomaly`, press Space and watch the crossing. Seeded practice repeats the same camera path and leaves your saved settings alone.

## Sound

Lane changes pan toward the direction you move. Wind builds as you accelerate and changes when you jump or slide. Each power-up has its own cue, and the pitch of shard pickups rises as you collect a chain. A sharp glass break means your shield took the hit. A heavier crash ends the run.

Each train has one continuous pass-by sound. The rumble builds on the side of its track, peaks as the carriages rush past, then fades into the distance. The pitch and timing follow the train’s speed relative to the cube. Reduced motion hides and silences passing trains. The train you board during Rail Rider stays visible.

Press <kbd>C</kbd> and turn on **Music** for a 30-second synthwave loop. The music dips for power-ups, shield breaks and stage changes. It resumes where you paused and starts over on a new run. **Sound effects** controls the wind, trains and action cues together.

As you enter a tunnel, the music gradually gets quieter and loses its high frequencies. It brightens again as daylight returns. Short echoes bounce between the walls after jumps, pickups and impacts. Wind and trains get a subtler echo so you can still hear individual cues.

The game embeds 19 effects and two stereo loops as Ogg Opus clips. They play offline through Web Audio in browsers that can decode Ogg Opus. The game still runs if audio is unavailable.

## How to play

Run as far as you can. Hitting an obstacle ends the run unless you have a Shield, Overdrive or a moment of protection after either one ends.

### Controls

| Key | Action |
|---|---|
| <kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd> | Switch lane |
| <kbd>↑</kbd>, <kbd>W</kbd> or <kbd>Space</kbd> | Jump |
| <kbd>↓</kbd> or <kbd>S</kbd> | Slide (or drop quickly while in the air) |
| <kbd>Space</kbd> or click | Start, or play again |
| <kbd>Esc</kbd> or <kbd>P</kbd> | Pause and resume. On the title or end screen, go back to Game Vibes |
| <kbd>Q</kbd> (while paused) | Go back to Game Vibes |
| <kbd>R</kbd> twice | Restart during play, pause, countdown or game over. Confirm within two seconds |
| <kbd>C</kbd> | Settings and lifetime stats. Use ↑ ↓ to select, ← → or Enter to change, Esc to return |
| <kbd>F3</kbd> | Toggle FPS |
| <kbd>M</kbd> | Mute or unmute all sound |
| <kbd>?</kbd> | Show the controls |

The game pauses when its window loses focus or you open help during a run. Close help with any key, then press <kbd>Esc</kbd> or <kbd>P</kbd> to resume.

Resuming gives you a three-second countdown with rising tones. Press pause again to cancel. The last 120 milliseconds accept moves for launch. During play, a jump pressed up to 120 milliseconds before landing carries into your next jump. Two fast taps can cross both lanes.

**Touch** — Tap to start and swipe left, right, up or down. Use the pause button for a break. Tap Restart twice to confirm.

**Standard controller** — Use the D-pad or left stick to move and navigate. A starts, jumps or selects. B slides or goes back. Start pauses or resumes, X twice restarts, Y opens settings and View opens help.

For practice, open `index.html#seed=42` with any numeric seed. Restarting repeats the course. Practice runs leave saved scores, lifetime stats and settings untouched.

| Start near | Practice URL | Lead time |
|---|---|---|
| Stage 11 · First Contact | `index.html#seed=45&phase=anomaly` | 6 seconds |
| Stage 12 · Echo Chamber | `index.html#seed=45&phase=echo` | 2 seconds |
| Stage 13 · Reversal | `index.html#seed=45&phase=reversal` | 2 seconds |
| Stage 14 · Polarity | `index.html#seed=45&phase=polarity` | 2 seconds |
| Stage 15 · Fault Line | `index.html#seed=45&phase=fault` | 2 seconds |
| Stage 16 · Freefall | `index.html#seed=45&phase=freefall` | 2 seconds |
| Stage 17 · Reflection | `index.html#seed=45&phase=reflection` | 2 seconds |
| Stage 18 · Paradox | `index.html#seed=45&phase=paradox` | 2 seconds |
| Stage 19 · Pursuit | `index.html#seed=45&phase=pursuit` | 2 seconds |
| Stage 20 · Last Stand | `index.html#seed=45&phase=stand` | 2 seconds |
| Stage 21 · Infinity | `index.html#seed=45&phase=infinity` | Direct |
| Stage 30 · Hunter MK 2 | `index.html#seed=45&phase=infinity&stage=30` | Direct |

For Infinity practice, append `&stage=N` with a whole number from 21 to 1,000,000. You start with the Solar chassis and a fresh score. The stage selector only applies to seeded practice.

### Obstacles

| Obstacle | Looks like | How to get past |
|---|---|---|
| **Sentinel** | Tall red armoured wall with a lens that tracks your lane | Switch to another lane |
| **Roller** | Low spinning drum with amber and black stripes | Jump over it |
| **Press** | A suspended row of pulsing magenta pistons | Slide under it |

The machines light up the deck in their lane. The moving parts stay inside fixed collision boundaries, so you can time a move by the distance to the machine. Reduced motion stills the machinery and hides passing trains.

Watch for pairs of sentinels with one open lane, zig-zags, and rows with all three machines side by side. Later on, a roller can lead straight into a press. Every pattern leaves a way through.

### Scoring

- You earn points for the distance you run, and faster running earns them faster.
- Each **shard** (a spinning yellow crystal) is worth **25 points**. Shards often mark the safe lane, or follow the arc of a good jump.
- A chime plays and a banner shows every 1,000 points.
- Your best score is saved and shown in the top right. A checkered BEST stripe marks where your highest-scoring run ended. Existing saves need a new record before a distance is available.
- Settings shows lifetime runs, distance, shards and longest survival. Restarted runs count toward totals. Only a completed run sets a score record.
- A fatal hit freezes the course. The cube’s armour breaks away in slow motion as sparks bounce across the road. With a moving camera, each crash randomly picks a three-quarter view, a low trackside shot, a high angle or a visor close-up. You never get the same angle twice in a row.
- **WIPEOUT** shows your score, best, distance, shards and stage along the bottom.
- Press <kbd>Space</kbd> or tap to retry immediately, even during the crash. Turn off **Motion effects** or use your system’s reduced-motion setting to skip straight to the still frame.

### Power-ups

Timed power-ups show the remaining seconds and sound warning tones during the final two seconds. The first power-up appears about 15 seconds in, then about every 30–40 seconds. Each one sits in the open lane beside a sentinel, so you can always reach it.

| Power-up | Looks like | What it does |
|---|---|---|
| **Shield** | Cyan crystal | A faceted cyan canopy takes one hit for you and compresses when you slide. The obstacle shatters and you can't be hurt for a second. Lasts until it's used. |
| **Magnet** | Green ring | For 9 seconds, pulls in shards from every lane ahead of you. |
| **x2 Score** | Gold gem | For 10 seconds, distance and shards count double. |
| **Overdrive** · rare | Lightning bolt | For 6 seconds, smash through machines for 100 points each. You reach 1.5× speed and ease back to normal over the final second. |
| **Rail Rider** · rare | Ladder-shaped rails | Ride the left train for 8 seconds. Jump through four arcs of violet shards worth 75 points each, then land automatically in the clear centre lane. |

From stage 3, each eligible pickup has an 8% chance of being rare. Both rare powers share a 90-second cooldown, even if you miss the pickup. When a tunnel would block the ride, a rare roll gives you Overdrive. Both powers preserve a carried Shield.

**Overdrive** turns the cube racing red with white stripes, extra armour, a gold glare and twin lightning trails. Aim for the machines. You have one second of protection after the boost ends to line up your next dodge.

**Rail Rider** steers for you. Jump as the JUMP cue appears to catch all five shards in each arc, up to 1,500 points across the ride. Missing a shard is safe. Lane controls resume when you land.

The bottom of the screen shows each active power-up. Timed powers have a countdown and a shrinking bar that turns red for the last two seconds.

To try the rare powers in practice, open `index.html#seed=192` for Overdrive in the centre lane near 906 m or `index.html#seed=151` for Rail Rider in the left lane near 874 m.

### Stages

| Stage | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Reached at | start | 20 s | 40 s | 60 s | 80 s | 100 s | 140 s | 160 s | 180 s | 200 s | 230 s | 260 s | 290 s | 320 s | 350 s | 385 s | 420 s | 455 s | 490 s | 530 s |

**Anomaly** begins at 3 minutes 50 seconds. The city goes dark, the music fades and an eclipse replaces the sunset. The road clears as you pass through five illuminated rings. You can still steer, jump and slide. The eclipse remains over the city as the Phantom arrives. Reduced motion keeps the rings stationary as you pass through them and skips the zoom.

**Stage 11 · First Contact** — A black cube with a crimson visor replays your moves two seconds later. Its first pulse is harmless. After that, each pulse locks a charged plate onto the lane the Phantom occupied at the warning. The three bars show the lanes and the cyan pointer follows your steering. Switch to the gold shards or jump over the plate as the bar runs down. The Phantom itself is harmless. After 26 seconds it dissolves into shards. Follow the trail for a Shield, or ×2 Score if you already have one.

**Stage 12 · Echo Chamber** — At 4 minutes 20 seconds, a violet Phantom with a double visor joins the crimson one. It replays your moves 3.25 seconds later. They take turns firing, then attack together. One chevron marks a crimson plate, two mark violet. When they target the same lane, both pulses merge into one hit. A gold shard trail always marks a clear route. The Phantoms dissolve before the next tunnel.

**Stage 13 · Reversal** — At 4 minutes 50 seconds, two arcs of light guide you from the floor to the ceiling. The transfer is automatic. Left and right still follow the screen. Jump away from the deck to clear orange rollers and slide against it to pass the violet presses. Follow the gold shards through the red machines. A Magnet or ×2 Score appears after the first slide.

In Directed mode the camera rolls with you. Chase, Fixed and reduced motion keep the horizon steady, so you'll see the cube hanging upside down. The cube returns to the floor for one last jump and slide.

**Stage 14 · Polarity** — At 5 minutes 20 seconds the tunnel splits into two routes. Steer through the cyan double arrow for the ceiling route and five extra shards. The amber bars keep you on the floor. The cyan gate can appear on either side. Both routes rejoin before three cyan gates automatically lift you over a broken section of road.

**Stage 15 · Fault Line** — At 5 minutes 50 seconds a stretch of road flashes red, cracks and falls away. Move onto a solid lane by following the gold shards. When all three lanes break, jump at the cyan arrows. The gaps get wider as you go. A Shield can carry you across one missed gap and lands you beyond its far edge.

**Stage 16 · Freefall** — At 6 minutes 25 seconds the road rises above the city. Three chains of moving platforms lead back to the highway. Jump at the cyan arrows, then steer in the air towards the white landing frame. It predicts where the platform will be when you land. The gold arrow shows which way to move. The Directed camera swings out for the first jump in each chain.

**Stage 17 · Reflection** — At 7 minutes the road splits into two views. One set of controls moves both cubes. Find the lane that’s clear on both tracks. At later forks the gold shards appear only after you pass the blockers. Each shard counts once, and one Shield protects both cubes if they collide at the same time.

**Stage 18 · Paradox** — At 7 minutes 35 seconds the amber road turns overhead. Jump to push both cubes away from their own road, or slide to hug both surfaces. At a fork the centre is blocked. Pick the side with the low hurdle and jump, or the side with the hanging press and slide. Return to the centre between forks. The roads reunite.

**Stage 19 · Pursuit** — At 8 minutes 10 seconds the Hunter catches up. The amber sight follows your lane. Once it turns red, switch lanes and hold your new line until the shot or hammer lands. Jump both breaks in the road. Every eight cyan shards fire a counterattack at one of the Hunter’s joints. Gold shards and score multipliers leave the charge meter unchanged.

**Stage 20 · Last Stand** — At 8 minutes 50 seconds the Phantom rejoins the Hunter. Dodge the laser, jump the charged plate and follow the cyan shards through their combined attack. The highway breaks away below you. Ride the ceiling across the gap, then go after the exposed core. Damage and charge carry over from Pursuit. Each counterattack here earns 500 bonus points.

Survive the last volley and the core feeds your final shot automatically. Each surplus charge is worth 100 points. Defeating the Hunter awards 5,000 points and the gold Solar chassis for the rest of this run. Sunrise marks the start of Infinity at 9 minutes 50 seconds.

**Stage 21 onward · Infinity** — Pass beneath the glowing ∞ and follow the gold. Your score carries on. Each stage lasts 30 seconds. Most pair two different challenges, with a short breather when the rules change halfway through. Follow the gold in Slipstream, dodge Phantom plates in Afterimage, jump the broken deck in Fracture or find the shared lane in Reflection.

- **Express** — On stages ending in 4 or 8, stay in the centre for a pickup before the tunnel. You can find Overdrive and Rail Rider here.
- **Hunter** — Every tenth stage from 30 onward brings back the Hunter. Watch for two red sights locking together. Move into the cyan lane to escape both beams and charge your counterattack.

Each stage has its own colour. The rails, lane markings and gates shift to it, and the sky takes on a faint tint.

Between stages, light races along the lane seams and rises in ribbons on both sides of the road. Wind streaks grow longer and more frequent as your speed climbs. Jumps, slides and power-ups give them a brief extra push.

A slight outward motion blur fades in along the bottom and sides during the first three seconds. It increases gradually to a maximum radius of 1.6 pixels at stage 6. The centre and HUD stay sharp. Fixed camera and reduced motion both disable the blur.

Both outer lanes start glowing at stage 4 and reach full brightness at stage 5. The centre lane starts glowing gold at stage 7 and brightens through turquoise and violet before reaching full brightness in warm white at stage 10.

The runner’s visor brightens and its twin exhaust trails lengthen, tapering into a soft glow. Small cubes start orbiting it from stage 2, and a spinning wireframe shell appears from stage 3. A ring sweeps across the track at each stage-up.

The title rolls straight into the run. The camera widens as you accelerate. A single cyan strip tracks your turns and flashes amber as you collect shards. It splits into a narrow glare during slides, close calls and power-ups. Collect three shards in a row to trigger the same reaction.

Reduced motion keeps the visor reactions instant and skips the idle sweep. It also turns off wind streaks, light ribbons, dynamic field of view and camera shake.

The track speeds up quickly for the first minute, then more slowly. From stage 7 to stage 10, each 20-second stretch adds 1.2 m/s. You reach stage 10 at 44.4 m/s and keep accelerating gently until you hit 46 m/s.

### Tips

- Look far ahead. Obstacles appear well before you reach them.
- Pressing <kbd>↓</kbd> in mid-air drops you straight down and goes into a slide when you land, which you need for a roller followed by a press.
- Save shard-hunting for when you have a Magnet. Early on, staying alive matters more.

---

## Made with

- [three.js](https://threejs.org) 0.180, loaded from the `three.min.js` Game Vibes keeps beside the games, so it plays offline
- Original effects, wind and music generated with OpenAI Sound, mixed in Web Audio
- Built for Omarchy's Game Vibes launcher

## Regression tests

Run these commands from the game folder on Omarchy with Chromium, npm and
Node.js installed. The test uses the shared `../three.min.js` and an isolated
browser profile. It never reads or changes your saved scores.

```bash
deps=$(mktemp -d)
npm install --prefix "$deps" --ignore-scripts --no-save playwright-core@1.56.1
NODE_PATH="$deps/node_modules" node tests/game.cjs
```

Set `CHROME` and `THREE_JS` to override the executable and renderer paths.
CI verifies the renderer checksum and runs the game in ultrawide and portrait
windows. It exercises keyboard response at 30–240 Hz, simulated controllers and swipes, long frames, countdowns, restarts, display settings, saved scores and statistics. Rendering checks cover gradual acceleration effects, the skyline loop, trail transparency, obstacle placement, animation, piston clearance, reduced motion, particle cleanup and draw calls on a busy track. Rare pickup checks cover the shared cooldown, shield preservation, boost speed, all four train jumps and a clear return to the road. Offline Web Audio checks cover clip decoding, stereo placement, continuous train passes, pickup bursts, the music loop, speed changes, muting and sound cleanup on pause and restart. Finale replays cover empty and full charge routes, camera modes, pause during the final shot and the one-time reward. Infinity checks cover Stages 21–41, both rare Express pickups and a practice run starting at Stage 1,000.

Game versions use major.minor.patch in the page metadata.
