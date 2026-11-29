# Santa Runner — Creation Plan

> For Copilot: Build this game exactly as specified below. Do not invent new mechanics. If a detail is marked `[Default]`, use that default unless it breaks the build. Build Level 1 first and get it fully playable before adding Levels 2-5.

## 1. Game Overview

- **Project name:** `santarunner`
- **Theme:** Christmas
- **You play as:** Santa
- **Core loop:** Start at the Santa Workshop -> pick gifts for your bag -> navigate a maze -> interact with a house to see what gift it wants -> give a matching gift from your bag -> avoid the Grinch squad patrolling the maze -> return to the Workshop to refill when your bag is empty -> fill every house -> return to the Workshop and press X to exit early, or wait for time to run out.
- **Time limit:** Each level is a night-to-daytime cycle. You have 5 minutes to fill houses and exit.
- **Solo jam:** UOGDC x uOttaHack mini game jam, Sat Nov 28, 9 AM - 10 PM. Build for a web link judges can open and play immediately.

## 2. Tech Stack — Locked

- **Engine:** Phaser 4.0.0
- **Language:** JavaScript (not TypeScript)
- **Bundler / template:** Vite, minimal template, Web Bundler option
- **Setup already done:** `npx create-game`, project name `santarunner`, Web Bundler > Vite > Minimal > JS. Dev server runs and shows the default Phaser screen.
- **Do not use:** Godot, Unity, Python/Pygame, React, or any client framework for this build.

### Project structure (from root)

```
santarunner/
├── index.html                 # DO NOT put game code here. Vite entry point only.
├── package.json
├── vite.config.js
├── public/
│   └── assets/
│       ├── bg.png
│       ├── house_empty.png
│       ├── house_full.png
│       ├── logo.png
│       ├── workshop.png
│       ├── gifts/             # 16 color + shape gift sprites (see Section 6)
│       ├── grinch_movement/   # Directional walk and planting frames
│       ├── power_trap/        # Powerup and trap icons
│       ├── santa_movement/    # Directional walk frames
│       ├── selection/         # Color swatches and gray shape icons
│       └── unused/            # Inventory only; do not load or use
└── src/
    ├── main.js                # Game bootstrap
    └── game/
        ├── main.js            # Phaser.Game config: width, height, physics, scenes
        └── scenes/
            └── Game.js        # Scene code lives here: preload(), create(), update()
```

- `index.html` loads `src/main.js`. Game code goes in `src/scenes/Game.js`.
- `main.js` creates `new Phaser.Game(config)` with `type: Phaser.AUTO`, arcade physics, and the Game scene.

## 3. Phaser Basics for This Project

- `preload()` — load images/audio. Example: `this.load.image('santa', 'assets/santa.png')`
- `create()` — place objects on screen once, set up controls, collisions, houses, Grinches, workshop.
- `update()` — runs 60 times per second. Movement, patrol, and overlap checks go here.
- Use placeholder colored rectangles first. Swap in real art only after the core loop is playable.

## 4. Levels, Mazes, and Time

- **Total levels:** 5 fixed mazes.
- **Build order:** Build Level 1 completely first. Add Levels 2-5 only if time remains.
- **Houses per level:**
  - Level 1: 5 houses
  - Level 2: 7 houses `[Default progression]`
  - Level 3: 8 houses `[Default progression]`
  - Level 4: 10 houses `[Default progression]`
  - Level 5: 12 houses
- **Maze size:** Level 1 is compact, roughly 3-4 blocks by 4 blocks in the user's words. Aim for a maze a player can cross in 30-60 seconds, with room for 5 house spots, 1 workshop, and 1 Grinch patrol loop. Use a tile grid, 32px or 48px tiles `[Default]`. Walls block movement with arcade physics collision.
- **Movement feel:** Santa accelerates and decelerates smoothly with responsive friction (`playerDrag = 2400`). Use a centered 32x42 rectangular Arcade hitbox aligned to the sprite center to better cover Santa's visible lower edge while fitting within the maze corridors. Keep axis-separated wall collision so Santa can still move tangentially along a wall; if blocked and unable to move, stop the walk animation on the frame facing that wall. When idle without input, reset to `santa_down_1`.
- **Workshop position:** Fixed on maze cell `[0][1]`, replacing that wall tile. Select its entry point from adjacent open maze cells using the same interaction-point and doorstep algorithm as houses; its only adjacent open cell is `[1][1]`. Place the interaction circle at that point. Santa starts at the doorstep outside the Workshop.
- **Workshop entry/exit animation:** On interaction, animate Santa from the doorstep into the center of the Workshop while shrinking him. When the Workshop panel closes, play the same animation in reverse, returning Santa to the doorstep and restoring his original display-sized scale (not scale `1`). Use a smooth 500 ms animation each way, configured by an editable constant at the top of `Game.js`; lock movement and other interactions during the animation.
- **Workshop immunity:** Santa is immune to Grinch contact while inside the Workshop and while on its doorstep interaction square. Implemented in Phase 4; do not add Grinch immunity during Phase 3.
- **Houses:** Fixed positions in the maze per level. House markers overlay wall tiles and are accessible from the adjacent open maze path. No icon or label above a house before interaction. What a house wants is a mystery until you interact with it.
- **Phase 2 implementation:** Level 1 has five fixed houses overlaid on wall maze cells. Pressing E near an accessible open-tile side of a house opens its request panel. The panel lists the current bag and supports mouse or number-key gift selection (1-9). Each selected gift fills the house slot; swapping a gift returns the previous one to the bag.
- **Phase 4 implementation:** Level 1 has one Grinch patrolling a fixed loop through the lower-right open corridors at 90 px/s. Contact removes one life, then returns Santa to the Workshop doorstep (`[1][1]`) while preserving the bag. Respawn uses an Arcade body reset to keep Santa at the intended coordinates. Santa is immune inside the Workshop and on its doorstep interaction square; losing all three lives restarts the level after the catch fade-out. Grinch Pause must stop both Grinch movement and its walk/plant animation, resuming the appropriate animation when the pause ends.
- **Phase 5 implementation:** Level 1 has a five-minute timer, a smooth night-to-day background transition, city lights that switch off at randomized times, an X exit gated on all houses being filled, timeout scoring, candy-cane score breakdowns, pass/fail results, and retry/replay. Levels 2-5 remain future progression work.
- **Time cycle and backdrop:** Each level lasts 5 minutes. Start at night with a dark navy background (`#101a38`) and a city skyline with warm lit windows behind the maze. As the timer counts down from 5:00 to 0:00, smoothly transition the background to daytime blue (`#bfe7ff`). Keep all city lights on through the first half of the timer, then turn each light off at its own randomized point between 50% and 90% elapsed; all lights are off by 90%. At 0:00, the level auto-exits and scores (see Section 8).
- **Maze background:** Draw one solid, borderless sand-colored rectangle (`#d8c291`) behind the maze walls and structures. This fill is separate from the sky, stays the same through the day/night transition, and is configured by `appearance.mazeBackground` in each level JSON.

## 5. Houses and Gift Requests

Each house has one gift specification. A specification can be one of three types:

1. **Color-only:** e.g. "green gift" — any shape in green matches (green triangle, green square, green circle, green rectangle, etc.).
2. **Shape-only:** e.g. "rectangle" — any color rectangle matches (green rectangle, blue rectangle, red rectangle, etc.).
3. **Exact / picky:** e.g. "red rectangular prism" — only that exact color + shape matches.

- **Gifts:** Defined by color + shape only; no patterns. No tags.
- **House as inventory slot:** Each house has only two states: filled and not filled.
  - A house holds one gift at a time.
  - When you give a gift, it stays in that house slot until you exit the level.
  - You can swap the gift in a filled house. Interact with the house again and press the gift number (1-9) for a different gift from your bag to swap it in. The old gift returns to your bag. Swapping does not change your bag count.
- **Interaction:** Walk up to a house and press E `[Default key]` to interact.
  - Interacting opens a panel showing:
    - The house's specification using selection images
    - All gifts currently in Santa's bag using gift images
  - The player clicks a gift in the bag, or presses its number key (1-9), to deliver it, or closes the panel to walk away.
  - If the player does not have a matching gift, they can either risk giving a wrong gift (see Section 8) or close the panel and go back to the Workshop to refill.

## 6. Gifts — Colors, Shapes, and Art

### Shapes (drawn by the user)

- Rectangular prism
- Cube
- Cylinder
- Heart box
- Hexagon box — later levels only

### Colors

- Base colors: red, blue, green, yellow

### Art rule — critical

- Use the matching sprite in `public/assets/gifts/` for each available color and shape; do not tint a single source sprite to create other colors.
- Gift filenames use `rect` for rectangular prism and `heart` for heart box. For example, `red_rect.png` is a red rectangular prism and `blue_heart.png` is a blue heart box.
- Use gift images instead of visible gift-name text in the bag, Workshop, and house-delivery choices.

### Gift data model

Each gift in the bag is an object with:

```js
{
  shape: 'rectangular-prism' | 'cube' | 'cylinder' | 'heart-box' | 'hexagon-box',
  color: 'red' | 'blue' | 'green' | 'yellow'
}
```

## 7. Workshop, Bag, and Exit

- **Bag size:** 4 gifts maximum (base). This may change during tuning, keep it as a config variable.
- **Picking gifts:** At the Workshop, the player picks gifts to fill the bag. For each slot, the player specifies color and shape using the Workshop controls. A Random Gift button adds a randomly selected available Level 1 color and shape combination. The player can fill up to 4 and refill at any time by returning to the Workshop.
- **Workshop controls:** T/G move to the previous color/shape and Y/H move to the next color/shape. Show T/Y and G/H beside their respective selector arrows. Press B to add the selected gift or N to add a random gift. The Random Gift button chooses uniformly from the available Level 1 colors and shapes.
- **Bag UI:** HUD shows bag count as `x / 4` and gift images in the bag when interacting with a house or at the Workshop. At the Workshop, each gift has a `-` button; pressing its number (1-9) removes it from the bag. In a house panel, number keys still select gifts for delivery.
- **Bag size power-up:** See Phase 6, Section 16. The +1 Bag Space powerup increases bag capacity permanently for the level. Do not increase bag capacity in the core build except via that powerup.
- **Exit:** The exit is at the Workshop. The user called it "the village" in one message — that means the Workshop, there is no separate village exit.
  - Press X at the Workshop to exit early.
  - X only works when all houses are filled. If any house is still not filled, X does nothing.
  - If the 5-minute timer runs out, the level auto-exits, even if not all houses are filled. Unfilled houses score 0.

## 8. Scoring — Candy Canes

- **Success is measured in candy canes.** The user also used the word "credits" — that means candy canes, same unit. All scores are integers. No decimals.
- **Scoring happens at exit**, whether you exit early with X or time runs out.
- **Correct gift:** A house with a right gift earns +100 candy canes, plus a time bonus.
  - **Time bonus (per correct house):** +20 per minute early, linear, in 30-second steps.
  - Formula: `timeBonus = floor(secondsEarly / 30) * 10`
  - Examples: 29 seconds early = +0. 30 seconds early = +10. 60 seconds early = +20. 90 seconds early = +30. 2 minutes early = +40.
  - If time runs out, secondsEarly = 0, so time bonus = 0.
  - Example for Level 1, exiting 90 seconds early with 5 correct houses: each correct house = 100 + 30 = 130, total = 650.
- **Wrong gift:** A house with a wrong gift is still filled, so it counts toward "all houses filled" for early exit, but its score is:
  - Roll a random integer from -100 to +25 (uniform, integer only), rolled at exit.
  - Plus +50 per matching criterion.
  - Matching criteria are the parts of the request: color and shape.
  - A color request may accept one color or an array of alternatives; matching any listed color counts as the single color criterion.
  - Examples:
    - Want green rectangle, give green square: color matches, shape does not = +50.
    - Want green rectangle, give red rectangle: shape matches, color does not = +50.
    - Want green rectangle, give red square: no match = +0.
    - Want green (color-only), give red rectangle: no match = +0. Shape is irrelevant for a color-only request.
    - Want rectangle (shape-only), give green square: no match = +0. Color is irrelevant for a shape-only request.
  - So a wrong gift can score from -100 to +75 in the one-match case (max roll +25, plus +50).
  - The gift stays in the house until exit unless you swap it for a different gift before exiting.
- **Pass / fail threshold:** To pass a level, total score must be at least:
  - `passThreshold = 0.85 * 100 * numHouses`
  - Level 1 (5 houses): 425. Level 5 (12 houses): 1020.
  - This is 85% of the base 100 per house, i.e. roughly 85% of houses need good gifts. Time bonus counts toward the total.
  - If total score is below the threshold after exit (early or timeout), the level fails and must be retried.
- **Unfilled houses:** Score 0. They also block early exit with X.
- Keep all numbers (100, -100 to +25, +50 per match, +20 per minute, 85% threshold, 5 minutes) tunable in one config section at the top of `Game.js`.

## 9. Grinches

- **Movement:** Patrol route only for the jam build. Each Grinch follows a fixed loop of waypoints in the maze.
- **Chase AI:** Stretch only. Do NOT build chase AI until patrol, lives, and delivery all work.
- **Count per level:**
  - Level 1: 1 Grinch
  - Level 2: 2 Grinches `[Default progression]`
  - Level 3: 3 Grinches `[Default progression]`
  - Level 4: 4 Grinches `[Default progression]`
  - Level 5: 5 Grinches
- **Getting caught:** If a Grinch touches Santa outside the Workshop safe area, Santa loses 1 life and returns to the Workshop after a catch/respawn transition. The Workshop and its doorstep interaction square are safe from Grinch contact. Use `Body.reset()` at the Workshop doorstep (`[1][1]`) so the physics body and sprite stay synchronized. On respawn, keep the current bag `[Default]`.
- **Lives:** 3 lives per level.
  - Lose all 3 lives: restart the current level.
  - On respawn, keep the current bag `[Default]`.
- **Grinch speed:** Slower than Santa's walking speed `[Default]`, so the player can outrun a patrol if spotted early.
- **Catch/respawn animation:** Lock movement and disable Santa's physics body during a 500 ms caught flash, fade out over 200 ms, reset Santa at the Workshop doorstep (`[1][1]`), and fade back in over 200 ms. If no lives remain, restart the level after the fade-out.
- **Trap planting (Phase 6):** In Phase 6, a Grinch also plants traps. See Section 16.

## 10. Controls

- **Move:** WASD or Arrow Keys
- **Interact with house / workshop:** E
- **Select gift in bag UI / swap gift in house slot:** Mouse click, or number keys 1-9
- **Workshop color:** T / Y
- **Workshop shape:** G / H
- **Add selected gift:** B
- **Add random gift:** N
- **Use Grinch Pause (Phase 6):** Z
- **Exit early at Workshop (only when all houses filled):** X
- **Close panel:** E or Esc `[Default]`
- **Help:** Press the bottom-right Help button to show the tutorial; close it with E, Esc, or its close button.

## 11. HUD and Screens

HUD (always visible during a level):
- Lives: show three heart icons in a vertical stack at the left side of the screen; start with full hearts and turn one into an empty heart each time Santa loses a life.
- Houses filled: `x / 5` (Level 1) — filled means a gift is in the slot, right or wrong
- Bag: `x / 4` (base, increases with +1 Bag Space powerup)
- Candy canes: total (scored at exit, show running estimate if simple, otherwise show at exit screen)
- Timer: time remaining, 5:00 down to 0:00, night to daytime
- Level: `Level 1 / 5`
- Pass threshold for this level (e.g. Level 1: 425)
- Powerups (Phase 6): Grinch Pause charges and remaining pause time, plus active timers for Reindeer Boost, Eggnog, and Frost Freeze
- Approved active powerup/trap icons at the top-right edge of the game; see Section 17.
- Help button over the bottom-right city area; the tutorial overlay pauses gameplay while open.

Screens needed:
- Start screen (title + Play)
- Level complete / pass screen (candy canes earned, time bonus, Next Level)
- Level fail screen (score below threshold, or 3 lives lost — retry level)
- Win screen after Level 5

## 12. Build Order for Copilot

Build in this order. Do not skip ahead.

1. **Phase 1 — Movement + maze:** Player rectangle moves with WASD/arrows, maze walls with collision.
2. **Phase 2 — Houses + interaction:** 5 houses in Level 1, E to interact, panel shows house spec + bag, click / number key to deliver. Houses are inventory slots with filled / not filled states.
3. **Phase 3 — Workshop + bag:** Place Workshop on maze cell `[0][1]` with an accessible doorstep and interaction circle. Start outside on the doorstep; animate Santa shrinking into the Workshop when opening its panel and reverse the animation when closing it. Let the player pick up to 4 gifts by color + shape, use B to add the selected gift or N for a random gift, remove a gift with its `-` button or number key (1-9), change color with T/Y and shape with G/H, and refill by returning. Lock movement during the animations. Do not implement Workshop immunity yet.
4. **Phase 4 — Grinches + lives:** 1 Grinch on patrol loop, touch = lose life, respawn at workshop, 3 lives = restart level.
5. **Phase 5 — Timer, exit, and scoring:** 5-minute timer, X to exit at Workshop only when all houses filled, auto-exit at 0:00, scoring at exit (correct +100 + time bonus, wrong -100 to +25 plus +50 per matching criterion), pass threshold 85% * 100 * numHouses, pass/fail screens, then Levels 2-5.
6. **Phase 6 — Powerups and traps:** See Section 16 for the full spec. Powerups spawn randomly, traps are planted by Grinches. Build this after Phase 5 works.
7. **Phase 7 — Art + polish:** Integrate the approved assets according to Section 17, then test the web build.
8. **Phase 8 — Data-driven levels:** Load level layout and settings from JSON; keep the creator schema and instructions in Section 19.

## 13. Stretch Goals (only after Phase 8 works)

- Grinch chase AI when Santa is close
- Additional gift shapes in later levels when matching assets are added
- Sound effects / music

## 14. What NOT to Do

- Do not add patterns to gifts.
- Do not add tags to gifts. Tags have been removed from this plan.
- Do not increase bag capacity above 4 in the core build, except via the +1 Bag Space powerup in Phase 6.
- Do not show a house's request with an icon above the house before interaction.
- Do not put game code in `index.html`.
- Do not switch to TypeScript, Godot, Unity, or Python.
- Do not use decimals in scoring. All candy cane values are integers.
- Do not allow early exit with X unless all houses are filled.
- Do not add new mechanics beyond this plan without asking the user.

## 15. Open Decisions for Copilot

Use the defaults in this file where the user has not specified a value. Keep all tunable numbers (100 per correct house, -100 to +25 wrong-gift roll, +50 per matching criterion, +20 per minute early / +10 per 30 seconds, 85% pass threshold, 5-minute timer, Grinch speed, maze tile size, plus all Phase 6 config variables in Section 16) in one config section at the top of `Game.js` so they are easy to change during playtesting.

## 16. Phase 6 — Powerups and Traps

> Build this phase only after Phase 5 works. All durations and intervals below are config variables at the top of `Game.js`.

### 16.1 Powerup Spawning and Pickup

- **Spawn rate:** 1 powerup every 60 seconds. Config: `powerupSpawnIntervalSeconds = 60`.
- **Spawn location:** Random open maze tile. Do not spawn inside walls, houses, or the Workshop.
- **Lifetime:** A spawned powerup pulses and fades out after 20 seconds if not picked up, then despawns. Config: `powerupDespawnSeconds = 20`.
- **Pickup:** Automatic on walk-over. No key press needed.
- **Powerup type:** Random on spawn, from the 4 types in Section 16.2.
- **Icons:** Use the matching images in `public/assets/power_trap/` for powerups and traps. Asset names are mapped in Section 17; adding or changing art must not change gameplay behavior.
- **Floor appearance:** Show a shining/glowing effect behind a floor powerup. Do not reveal planted traps; only show the existing planting indicator and pickup feedback.

### 16.2 Powerups

1. **+1 Bag Space**
   - Adds 1 permanent bag slot for the current level. Base bag is 4 and capacity caps at 9. Stacks if picked up multiple times and persists through respawns within the level. At capacity 9, further pickups are not collected.
   - HUD bag display updates to the new max, e.g. `x / 5`.

2. **Morphing Gift**
   - Gives a mystery gift that fits all colors and shapes. It has its own sprite image, not a hue-shifted gift sprite.
   - It takes a bag slot like a normal gift. If the bag is full, it cannot be picked up (no pickup).
   - It counts as a correct gift for any house request (color-only, shape-only, or exact), because it matches all colors and shapes. No tags exist in this game.

3. **Grinch Pause**
   - Adds 1 charge to the HUD. Charges stack if picked up multiple times.
   - Press Z to use 1 charge.
   - On use, stuns and pauses all Grinches for 10 seconds. Config: `grinchPauseSeconds = 10`. Paused Grinches stop moving and freeze on their current animation frame; they cannot catch Santa during the pause. Resume the walking or planting animation when the pause ends. Show remaining pause time in the HUD.
   - If no charges are held, Z does nothing.

4. **Reindeer Boost**
   - On pickup, immediately active for 30 seconds. Config: `reindeerBoostSeconds = 30`.
   - Santa movement speed becomes 1.5x normal.
   - Grinch movement speed becomes 0.8x normal.
   - Show the remaining boost time in the HUD. The effect ends automatically after 30 seconds, speeds return to normal.

### 16.3 Traps — Planting

- **Who plants:** A Grinch plants traps while on patrol.
- **How:** The Grinch stops and stands in one place for 3-5 seconds planting a trap. Config: `trapPlantTimeMinSeconds = 3`, `trapPlantTimeMaxSeconds = 5`.
- **Plant frequency:** Once every 60 seconds per Grinch. Config: `trapPlantIntervalSeconds = 60`.
- **Planting indicator:** While planting, show a small circular progress bar at the Grinch / trap location. This is the only visible warning.
- **After planting:** The trap becomes invisible. There is no UI marker for it. The player must remember where it was planted or deal with it when it triggers.
- **Trap lifetime:** A planted trap disappears after one trigger. It does not stay after triggering.

### 16.4 Traps — Effects

There are 4 trap types. The trap type is chosen randomly when planted.

1. **Eggnog**
   - Santa gets drunk. Screen goes wobbly (filter) for 25 seconds. Config: `eggnogSeconds = 25`.
   - Controls are also backwards / reversed for the same 25 seconds: up is down, left is right, and vice versa.
   - Timer continues during Eggnog. Movement is still possible, just wobbly and reversed.

2. **Ice Slip**
   - Santa loses all gifts in the bag instantly. Bag becomes empty. Gifts already placed in houses are not affected.
   - No duration, instant effect.

3. **Frost Freeze**
   - Santa freezes in place for 3 seconds and cannot move. Config: `frostFreezeSeconds = 3`.
   - Timer continues during the freeze. Grinches keep moving unless paused.

4. **Lump of Coal**
   - A lump of coal is dropped into Santa's bag. It takes up a bag slot and cannot be delivered to any house.
   - If the bag is full when the coal is added, it replaces an existing gift slot (that gift is lost).
   - Choose the replaced slot randomly.
   - The coal is automatically thrown out on entering the Workshop. No key press needed to discard it.
   - Coal does not count as a gift for delivery, and it does not count toward bag pickup rules for other powerups except that it occupies a slot.

- **Trap planting indicator:** Show only its circular progress ring while planting. Traps stay invisible after planting; show the matching trap image in the pickup animation when triggered.
- **Pickup feedback:** Play a small visual pickup animation when Santa collects a powerup or triggers a trap.
- **Active-status display:** Show approved active powerups/trap effects in the top-right HUD; see Section 17 for pending display decisions.

### 16.5 Phase 6 Config Variables

Put all of these in one config section at the top of `Game.js`:

```js
powerupSpawnIntervalSeconds = 60
powerupDespawnSeconds = 20
grinchPauseSeconds = 10
reindeerBoostSeconds = 30
eggnogSeconds = 25
frostFreezeSeconds = 3
trapPlantTimeMinSeconds = 3
trapPlantTimeMaxSeconds = 5
trapPlantIntervalSeconds = 60
baseBagSize = 4
maxBagSize = 9
```

- **Phase 6 implementation:** Level 1 spawns powerups on open maze tiles, applies all four powerup effects, and has the Grinch plant invisible traps with a circular progress indicator. Trap effects, their timers, coal handling, and asset-ready icon slots are implemented in `Game.js`.

## 17. Art Asset Integration — Approved

Implement the approved visual behavior below without changing existing gameplay. Preserve Phase 5's night-to-day city-light transition.

### Asset inventory

- Root: `bg.png`, `emptyheart.png`, `fullheart.png`, `house_empty.png`, `house_full.png`, `logo.png`, `tutorial.png`, `workshop.png`.
- `gifts/`: `red`, `blue`, `green`, and `yellow`, each paired with `cube`, `cylinder`, `heart`, and `rect` sprites.
- `santa_movement/`: Santa walking frames 1-3 for each of `down`, `left`, `right`, and `up`.
- `grinch_movement/`: Grinch walking frames 1-3 for each direction, plus `grinch_planting_1.png`, `grinch_planting_2.png`, and `grinch_planting_3.png`.
- `power_trap/`: `1_bag_space.png`, `coal_lump.png`, `eggnog.png`, `frost_freeze.png`, `grinch_pause.png`, `ice_puddle.png`, `morphing_gift.png`, and `reindeer_boost.png`.
- `selection/`: `red_select.png`, `blue_select.png`, `green_select.png`, `yellow_select.png`, `cube_select.png`, `select_cylinder.png`, `select_heart.png`, and `select_rect.png`.
- `unused/`: inventory-only; ignore all contents and do not load or use these assets.

### Approved visual behavior

- **Santa:** Use the corresponding directional frames in order 1-2-3 as a looping walk animation while moving, at 100 ms per frame. When stationary, show `santa_down_1`. Preserve the existing movement and collision behavior.
- **Grinch:** Use the directional frames for patrol movement and loop the three planting frames during trap planting. Preserve the existing patrol and trap behavior.
- **Grinch animation size:** Keep planting frames normalized to the same visible width and height as the walking sprites.
- **Gifts:** Replace visible gift names with the matching gift image. Use `heart` for heart box and `rect` for rectangular prism.
- **Selection and requests:** Use the color swatches and gray shape icons to represent Workshop choices and single-criterion house requests. For an exact color-and-shape request, show the matching gift image (for example, `red_cube.png`) instead of separate selection icons. If the exact request accepts multiple colors, show one matching gift image per accepted color. A color-only request shows its color selection(s); a shape-only request shows its shape selection.
- **Powerups and traps:** Use the matching `power_trap/` image for each type: `1_bag_space` for Bag Space, `morphing_gift` for Morphing Gift, `grinch_pause` for Grinch Pause, `reindeer_boost` for Reindeer Boost, `eggnog` for Eggnog, `ice_puddle` for Ice Slip, `frost_freeze` for Frost Freeze, and `coal_lump` for Lump of Coal. Retain the existing pickup animation and add a shining effect behind powerups lying on the floor.
- **Top-right HUD:** Show timed active effects, Grinch Pause charges, and Bag Space increases; do not duplicate Morphing Gift or Coal, which are represented in the bag.
- **Structures and background:** Use `house_empty.png` and `house_full.png` for house states and `workshop.png` for the Workshop. Do not use `logo.png`; keep the existing title. Do not use `bg.png`; preserve the existing night-to-day city scene and lights.
- **Phase 7 implementation:** Approved sprites are loaded and used for Santa/Grinch animations, gifts, Workshop and house states, selection previews/requests, powerup/trap pickups, and top-right status icons. Floor powerups have a pulsing glow; the `unused/` assets remain untouched.

## 18. Art Integration — Agreed Decisions

1. Use `house_empty.png` and `house_full.png` for house states, and `workshop.png` for the Workshop.
2. Keep the existing title and the night-to-day city scene; do not use `logo.png` or `bg.png`.
3. Animate Grinch walking and planting with the corresponding sprites.
4. Show timed active effects, Grinch Pause charges, and Bag Space increases in the top-right HUD. Do not duplicate Morphing Gift or Coal there because their images appear in the bag.
5. Show only requested house criteria; color-only and shape-only requests use their selection art, while exact color-and-shape requests use matching gift image(s).
6. Keep current Workshop buttons and keyboard controls; use selection art as previews.
7. Use 100 ms per movement frame for the walk loops.

## 19. Phase 8 — Data-Driven Levels

- **Level files:** Keep playable level definitions in `src/game/levels/level<number>.json`. `src/game/levels/index.js` automatically imports and sorts matching files by their numeric `id`; Level 1 is `level1.json`.
- **Creator template:** Copy `src/game/levels/level-template.jsonc` to a new `level<number>.json`, remove comments, assign a unique numeric `id` and name, then edit its values. The template comments explain each field and provide an example house request with optional values commented out.
- **Grid and structures:** Define `grid.tileSize`, rectangular `grid.rows` (`1` = wall, `0` = walkable), the Workshop wall-cell coordinates, house wall-cell coordinates and request specs, plus the Grinch patrol route over walkable cells.
- **Level rules:** JSON also owns the available shapes, Grinch speed and trap planting, starting lives, bag capacity, timer, powerup/trap pools and timings, scoring values, day/night color palette, and fixed maze fill color (`appearance.mazeBackground`). Gift colors remain shared game-wide as red, blue, green, and yellow; do not repeat or vary them in each level file.
- **Loading:** The game defaults to level id `1`. Start another level through Phaser scene data, for example `this.scene.start('Game', { levelId: 2 })`. Unknown ids and malformed grids produce explicit errors.
- **Phase 8 implementation:** The complete Level 1 layout and level-specific rules are loaded from `level1.json`; new `level<number>.json` files are discovered automatically. The commented creator template is stored beside the level files.
