<p align="center"><img src="icon.svg" width="128" alt="Hyperlane icon"></p>

# Hyperlane v1.8.0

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

The road stretches 170 metres ahead. Three rows of towers line each side, with lit offices, mechanical floors, neon rooflines and antenna beacons. Elevated trains run on truss spans beside the highway.

The deck reflects the runner, traffic and skyline in a second camera view. Brushed metal, tyre wear and drainage channels break up the reflections. Split views and broken stretches use their own road markings. The cube, machines and Hunter share a metal finish that catches light along bevelled edges while their signal colours stay bright.

From stage 3, the road sometimes runs through a dark tunnel. The cube’s headlights follow lane changes and reach farther when you jump. The broad lane glow fades into pairs of reflectors along the floor. A glint climbs the ribs on either side, brighter on the side you steer toward. Jump to carry it overhead or slide to keep it low. Sentinels cast red light on the walls, rollers cast amber and presses cast violet. You’ll always be back in the open at least four seconds before the next stage. In Infinity, tunnels return on Express stages.

Hyperlane batches obstacles, shards and orbiting cubes by type and draws only live particles. Each press and its suspension cables share one mesh. Gate lights share their support frames’ transforms. Shards in each trail share a rotation calculation. Soft contact shadows share one draw call. The wind runs in WebGL alongside the track. Dark themes combine bloom with the final colour conversion to save a full-screen rendering pass.

The main camera and the deck reflection share one update of the scene’s transforms. When both cameras are behind a whole group of towers, the renderer skips the faces pointing away down the course. Colour variants share geometry buffers, and all 30 tiles of the breach wall move independently in a single draw per view.

The game prepares shaders and textures on the title screen to reduce stutters when you start a run or crash for the first time.

Dark themes use OLED-friendly defaults. The background is black, bloom is softer, and the HUD and menu text shift a few pixels over three minutes. Reduced motion disables that shift. Menus dim after 45 seconds. To keep the original dark theme background and brightness, open `index.html#oled=0` or append `&oled=0` to an existing URL fragment. Light themes keep their own palette.

The game smooths geometry at your selected resolution. With bloom enabled, it uses up to four samples per pixel on supported hardware before adding the glow.

Press <kbd>C</kbd> or choose **Settings** to change music, sound effects, camera, motion effects and graphics quality. Dark themes also offer bloom and OLED controls. Music starts off. **Mute all** (M) silences both channels without changing their individual settings. System reduced motion takes priority. High, Medium and Low use 100%, 80% and 60% of the capped render dimensions. Quality stays at your selection. <kbd>F3</kbd> shows rendered frames per second, which drop to zero when the scene is frozen.

### Camera

Choose **Camera** in Settings with <kbd>C</kbd>. Use Left or Right to cycle views.

| Mode | What you see |
|---|---|
| **Directed** (default) | The chase camera can move to a new angle during a clear stretch. At the Anomaly crossing it arcs out over the city, drops towards the road through the rings and settles behind the cube before First Contact. It sweeps alongside the cube through impact, flies ahead to the Hunter at the eclipse and later tracks its retreat. In Reversal the camera rolls 180° with the cube. Paradox banks the amber view while the road turns. Pursuit pulls back for the Hunter’s approach. Last Stand follows the final shot and swings around the cube for sunrise. |
| **Chase** | The familiar lane and jump tracking, speed zoom, impacts and crash shots. Skips scripted angles. |
| **Fixed** | A centred view with a steady field of view. Steering, jumping and impacts leave the camera still. It follows transfers to the train and ceiling with a steady horizon. |

**Fixed** keeps the world animated. Turning **Motion effects** off or enabling system reduced motion also disables scripted angles and selects a steady view. Your preferred camera mode returns when motion is enabled again.

To compare views, open `index.html#seed=45&phase=anomaly`, press Space and watch the crossing. Seeded practice repeats the same camera path and leaves your saved settings alone.

## Sound

Lane changes pan toward the direction you move. Wind builds as you accelerate and changes when you jump or slide. Each power-up has its own cue, and the pitch of shard pickups rises as you collect a chain. A sharp glass break means your shield took the hit. A heavier crash ends the run.

Each train has one continuous pass-by sound. The rumble builds on the side of its track, peaks as the carriages rush past, then fades into the distance. The pitch and timing follow the train’s speed relative to the cube. Reduced motion hides and silences passing trains. The train you board during Rail Rider stays visible.

Press <kbd>C</kbd> and turn on **Music** for the original 30-second synthwave loop. **Blackout Drive**, a darker 60-second instrumental, takes over at stage 11. The VS poster brings in a 150 BPM EDM track for Intercept. Its 64-second loop plays for as long as the fight lasts. Blackout Drive keeps playing underneath and fades back in as the Hunter retreats, continuing through stage 20. The opening track returns at Infinity. The music dips for power-ups, shield breaks and stage changes. It resumes where you paused and starts over on a new run.

**Sound effects** controls wind, trains and action cues separately from music. At the Anomaly crossing, a rising turbine hits its peak at the middle ring. Each ring plays a higher pulse. A switching machine makes a sharp electronic zip that moves with it in stereo. The Breach Core locks in with a metallic snap. During Intercept, the lock and pulse follow the targeted lane in stereo. Listen for the reload ratchet and distinct sounds for cyan and gold pads. A rush of air marks a near miss and a chime signals Infinity.

As you enter a tunnel, the music gradually gets quieter and loses its high frequencies. It brightens again as daylight returns. Short echoes bounce between the walls after jumps, pickups and impacts. Wind and trains get a subtler echo so you can still hear individual cues.

The game embeds 38 effects and four stereo loops as Ogg Opus clips. They play offline through Web Audio in browsers that can decode Ogg Opus. The game still runs if audio is unavailable.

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

For practice, open `index.html#seed=42` with any numeric seed. Restarting repeats the course. Practice runs leave saved scores, lifetime stats and settings untouched. Append `&music=1` to a practice URL to hear the soundtrack without changing your saved preference.

| Start near | Practice URL | Lead time |
|---|---|---|
| Stage 11 · First Contact | `index.html#seed=45&phase=anomaly` | 6 seconds |
| Stage 12 · Intercept | `index.html#seed=45&phase=intercept` | 8 seconds, including the crash |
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

The machines light up the deck in their lane. Their moving parts stay inside each machine’s collision boundaries. In Stage 11, the entire machine can move sideways, taking its light and collision boundaries with it. Reduced motion stills the decorative parts and hides passing trains.

Watch for pairs of sentinels with one open lane, zig-zags, and rows with all three machines side by side. Later on, a roller can lead straight into a press. Every pattern leaves a way through.

### Scoring

- You earn points for the distance you run, and faster running earns them faster.
- Each **shard** (a spinning yellow crystal) is worth **25 points**. Shards often mark the safe lane, or follow the arc of a good jump.
- A chime and banner mark each 1,000 points outside the Anomaly. During Stages 11–20 the road prompts take priority.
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

To try the rare powers in practice, open `index.html#seed=64` for Overdrive in the centre lane near 1,083 m or `index.html#seed=172` for Rail Rider in the left lane near 1,042 m.

### Stages

| Stage | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Reached at | start | 25 s | 50 s | 75 s | 100 s | 125 s | 170 s | 195 s | 220 s | 245 s |
| Duration | 25 s | 25 s | 25 s | 25 s | 25 s | 45 s | 25 s | 25 s | 25 s | 30 s |

**Anomaly** begins at 4 minutes 35 seconds. The city goes dark, the music fades and an eclipse replaces the sunset. The road clears as you slow down through five illuminated rings. You can still steer, jump and slide. Reduced motion keeps the rings stationary as you pass through them and skips the zoom.

Gold marks the road between stages after the Hunter retreats. Stage lessons appear during the first 15 seconds of each stage. The Hunter’s health and attack cues stay visible throughout the fight. The jump cue and markings on the road stay active throughout. **Pause to read the current stage’s instructions** during stages 11–20. After a wipeout, look below the title for a tip about the obstacle that caught you.

Stage 12 lasts until you drive off the Hunter. Times from stage 13 onward are relative to the start of Reversal.

| Stage | Start | Duration | First move |
|---|---:|---:|---|
| 11 · First Contact | 4:35 | 60 s | Line up with a gap and watch for a late lane switch. |
| 12 · Intercept | 5:35 | Variable | Jump over the red pulse or change lanes. |
| 13 · Reversal | After Intercept | 60 s | Let the road flip, then jump the roller. |
| 14 · Polarity | +1:00 | 60 s | Choose a gate before you reach it. |
| 15 · Fault Line | +2:00 | 70 s | Leave the cracked centre lane. |
| 16 · Freefall | +3:10 | 70 s | Jump at the arrows, then steer in the air. |
| 17 · Reflection | +4:20 | 70 s | Jump both cubes with one press. |
| 18 · Paradox | +5:30 | 70 s | Jump away from both roads at once. |
| 19 · Pursuit | +6:40 | 80 s | Wait for red, then move to cyan. |
| 20 · Last Stand | +8:00 | 120 s | Dodge the Hunter and charge your counterattack. |
| 21 · Infinity | +10:00 | 30 s each | Follow the gold beneath the ∞ gate. |

**First Contact** — The camera settles behind the cube and holds steady. Towers on both sides pulse red, or stay red with reduced motion. One machine may start sliding into the next lane 0.55–0.75 seconds before impact. It turns cyan as it moves and its old lane opens up. Shards only appear in lanes that stay empty. As the rows get closer together, more machines switch and you have less time to react.

In the final five seconds, the **Breach Core** spans all three lanes. Its twin orange rams replace any carried Shield, punch through the wall and power the roof cannon. Even a midair lane change takes you through the pickup and into the crash. The visor stays red until the Hunter leaves.

**Intercept** — The Hunter fires six pulses in quick succession. Each red bolt leaves its eye and spreads into a wave as it hits the road. Jump over the wave or switch lanes. A slide alone leaves you exposed. One roller or wall arrives during each volley, in a different lane from the pulse.

- **Reload** lasts 3.43 seconds and gives you two chances to shoot. Follow the gold to a cyan pad, jump, then press slide in midair to slam down on it. Use Space then Down, A then B on a controller, or swipe up then down. Each slam fires a cyan bolt from the roof cannon for 10 damage. You can steer away as soon as you fire.
- **Bonus shot** — One randomly chosen pulse per volley lights a gold pad. Jump over that pulse in the marked lane. Press slide as the wave passes to land on the lit pad for 15 damage.
- The Hunter starts at 245 HP. Its armour cracks as it takes hits. At 5 HP or less it crosses its blades over its eye and flees. A perfect fight takes about 63 seconds. Hitting both reload pads each cycle without bonuses takes about 108 seconds. Missed pads extend the fight.
- Regular power-ups are disabled. Shards score as usual. You can keep steering as the Hunter flees and the road slows. After the retreat, the city lights return to normal and you get five seconds at stage 11 speed before Reversal.

**Reversal** — The cube makes two trips to the ceiling. Jump pushes you away from the deck. Slide keeps you close to it. Left and right always follow the screen. Watch for walls flanking the rollers and presses on the second trip. Directed mode rolls with you. Chase, Fixed and reduced motion keep the horizon steady.

**Polarity** — Follow the cyan arrows to the ceiling for bonus gold when you rejoin, or use a flat amber gate to stay on the floor. The ceiling gate changes sides on the second fork. Three cyan gates lift you automatically over a broken section of road.

**Fault Line** — Follow the gold onto solid tiles and hold that lane until the break ends. When all three lanes fall away, jump as the arrows reach your cube. The gaps widen and the time between them shrinks. A Shield can rescue you from one fall.

**Freefall** — Six chains of moving platforms lead back to the highway. The white frame predicts where the platform will be when you land. Jump before steering off a narrow platform. For a two-lane crossing, tap twice in the same direction while airborne.

**Reflection** — One set of controls moves both cubes. A wall on either track rules that lane out for both cubes. Later rows ask you to change lanes and jump or slide in the same move. Each shard counts once, and one Shield protects both cubes if they collide at the same time.

**Paradox** — The amber road rolls overhead. At a fork, the centre is blocked. Jump on the roller side or slide on the press side, then return to the centre. Later, either road can carry the roller. Check both before picking a side.

**Pursuit** — The amber sight follows your lane. When it turns red, dodge into the cyan shards. Every eight fire a counterattack automatically. A double lock leaves only one escape lane. Later strikes send a roller or press down the road after the shot. Gold shards and score multipliers leave the charge meter unchanged.

**Last Stand** — Damage and charge carry over from Pursuit. Escape the Hunter and the Phantom together, ride the ceiling across the break and weave through the machines guarding the exposed core. Each counterattack here earns 500 bonus points.

Survive the last volley and the core feeds your final shot automatically. Each surplus charge is worth 100 points. Defeating the Hunter awards 5,000 points and the gold Solar chassis for the rest of this run. Sunrise marks the start of Infinity.

**Stage 21 onward · Infinity** — Pass beneath the glowing ∞ and follow the gold. Your score carries on. Each stage lasts 30 seconds. Most pair two different challenges, with a short breather when the rules change halfway through. Follow the gold in Slipstream, dodge Phantom plates in Afterimage, jump the broken deck in Fracture or find the shared lane in Reflection.

- **Express** — On stages ending in 4 or 8, stay in the centre for a pickup before the tunnel. You can find Overdrive and Rail Rider here.
- **Hunter** — Every tenth stage from 30 onward brings back the Hunter. Watch for two red sights locking together. Move into the cyan lane to escape both beams and charge your counterattack.

Each stage has its own colour. The rails, lane markings and gates shift to it, and the sky takes on a faint tint.

Between stages, light races along the lane seams and rises in ribbons on both sides of the road. Wind streaks grow longer and more frequent as your speed climbs. Jumps, slides and power-ups give them a brief extra push.

Motion blur builds with speed along the sides and bottom. Boosts and fast moves stretch the streaks up to 6.5 pixels while the centre and HUD stay sharp. The camera picks up a light vibration at speed, with stronger kicks on jumps, landings, close calls and impacts. Fixed camera and reduced motion disable both shake and blur.

Both outer lanes start glowing at stage 4 and reach full brightness at stage 5. The centre lane starts glowing gold at stage 7 and brightens through turquoise and violet before reaching full brightness in warm white at stage 10.

The runner’s visor brightens and its twin exhaust trails lengthen, tapering into a soft glow. Small cubes start orbiting it from stage 2, and a spinning wireframe shell appears from stage 3. A ring sweeps across the track as you enter the early stages. From Reversal through sunrise the view stays steady at stage changes.

The title rolls straight into the run. The camera widens as you accelerate. A single cyan strip tracks your turns and flashes amber as you collect shards. It splits into a narrow glare during slides, close calls and power-ups. Collect three shards in a row to trigger the same reaction.

Reduced motion keeps the visor reactions instant and skips the idle sweep. It also turns off wind streaks, light ribbons, dynamic field of view and camera shake.

The track speeds up quickly for the first 75 seconds, then more slowly. Stages 7, 8 and 9 each add 1.2 m/s over 25 seconds. You reach stage 10 at 44.4 m/s and accelerate gently to 46 m/s. The Anomaly crossing slows you to 40.8 m/s. Stage 11 covers stage 7’s speed range over a full minute, reaching 42 m/s before stage 12 returns to 46 m/s.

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

The default run covers both displays and prints a time for each. Set
`TEST_VIEW=landscape` or `TEST_VIEW=portrait` to run just one. Set `CHROME`
and `THREE_JS` to override the executable and renderer paths.

Practice replays with the same seed reuse a WebGL context. Input-only ticks
advance the game and update the HUD without submitting a frame. The layout,
shader, pixel and draw-call checks use real WebGL renders.

CI runs landscape and portrait in parallel. Each job verifies the renderer
checksum before starting Chromium. A newer push or pull request update cancels
the superseded run for that branch or pull request.

The suite exercises keyboard response at 30–240 Hz, simulated controllers and swipes, long frames, countdowns, restarts, display settings, saved scores and statistics. Rendering checks cover gradual acceleration effects, the skyline loop, trail transparency, obstacle placement, animation, piston clearance, reduced motion, particle cleanup and draw calls on a busy track. Rare pickup checks cover the shared cooldown, shield preservation, boost speed, all four train jumps and a clear return to the road. Offline Web Audio checks cover clip decoding, stereo placement, continuous train passes, pickup bursts, the music loop, speed changes, muting and sound cleanup on pause and restart. Intercept tests cover airborne pickups, the forced crash, dodge-only runs, both damage routes and the retreat. A continuous input replay crosses the Anomaly, plays through all ten stages and reaches sunrise without consuming a Shield. Finale replays cover empty and full charge routes, camera modes, pause during the final shot and the one-time reward. Infinity checks cover Stages 21–41, both rare Express pickups and a practice run starting at Stage 1,000.

Game versions use major.minor.patch in the page metadata.
