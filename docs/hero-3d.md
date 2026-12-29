# The 3D cover

The homepage opens on "Make it pop." blown up as balloons, on strings held by
Pinch, in a paper boat marked "by Friday.". The full brief is Jay's
`HERO-3D-BRIEF.md`, which is not in this repo. This file records what was built,
where it departs from the brief, and what it measured.

## How a visit goes

1. `App.tsx` asks for the homepage and, if the browser can do it, for the 3D
   chunk and the balloons at the same time (`fetch.ts`).
2. First visit of a session: everything is a flat wireframe on paper. Pinch
   winds up and snaps, a circle runs out from the claw, and what it passes
   becomes solid. Any key, click, scroll or swipe skips it within one frame.
3. Later visits open settled. The full stop replays the intro.
4. Scrolling takes the camera under the water, where "It's Friday. Here's what
   popped." comes in before the first project slides over.

`Hero2D.tsx`, a drawn version with the same words, is shown when there is no
WebGL 2, when the browser would have to draw it in software, on Save-Data, when
the 3D is not ready within 1200 ms, and if the graphics context is lost. With
reduced motion the 3D draws one settled frame and stops.

## Where it departs from the brief

- **On a phone the boat sails 13% of the width, not 27%.** At 27% half of it
  left the screen.
- **On an upright tablet the headline is capped** at the size a 9:16 screen
  would give it. Uncapped, the letters came down onto the claws.
- **The boat waits when the pointer is heading for Pinch.** The boat follows the
  mouse, so without this Pinch moved out from under the first click 7 times in 16.
- **Pinch's three lines carry on** if one could not be said, rather than losing it.
- **The appendix code's off-screen stop never ran** (it was inside a comment),
  its clicks listened to the whole page, and it rebuilt on every resize. All
  three are fixed.

## Measured

Snapdragon X laptop, headless Chrome on the real graphics card, production build.

| | |
|---|---|
| Download | 157 kB gzip with `three`, budget 190 |
| Drawn each frame, laptop | 115 calls, 171k triangles, budget 130 and 180k |
| Drawn each frame, phone | 113 calls, 115k triangles, budget 120k |
| Ready after the page appears, laptop | 0.35 to 0.37 s |
| Ready after the page appears, phone with the CPU slowed 3 to 4 times | 0.64 to 0.68 s |
| At rest and with the mouse moving | 60 fps |

- `scene.ready()` waits for the card to finish its first frame, because starting
  earlier froze the intro for up to 0.3 s. The wait gives up 200 ms before the
  limit, so it can never be the reason a visit gets the drawn version.
- The first scroll after loading has one long frame, about 0.1 s, on a phone
  with its CPU slowed 4 times. The second does not.
- These are emulated phones. It has not been timed on a real one.
