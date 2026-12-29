# The 3D cover

The homepage opens on "Hi, I'm Jay.", and it is about the person and not the
projects. Each letter is one thing Jay is and has something in it that says so.
The full brief is Jay's `HERO-JAY-BRIEF.md`, which is not in this repo. It
replaced a cover where each letter was a room about a project (`git log` before
`c84aa63`). This file records what was built, where it departs from the brief,
and what it measured.

| | Says | Has in it | Does, when pointed at |
|---|---|---|---|
| J | Product designer | a cursor, and a wall switch that is day and night | is taken by the corner, pulled too big and put right |
| A | Coder | two braces and a semicolon | loses its semicolon, falls over, gets it back |
| Y | Human | a globe and a suitcase | flies the plane from Ahmedabad to Baltimore, and counts |
| . | Scroll | Pinch, holding it still | nearly rolls away |

And next to it is Jay, on a skateboard, with a laptop on one hand and in the
other the pencil that wrote the greeting. Press him for a kickflip. When the page
is upright there is no room beside the J, so he stands on top of it, with "Hi,
I'm" next to him.

## How a visit goes

1. `App.tsx` asks for the homepage and, if the browser can do it, for the 3D
   chunk and the shapes at the same time (`fetch.ts`). The first paint is flat
   lilac, by a few lines in `index.html` that run before any of the site's own
   code: it is the ball, from no distance at all.
2. Every load and every refresh: 5.35 seconds. The ball drops off the lens, wakes
   each letter by landing on it, and stops at the end of the name. Pinch lands on
   top. A giant pencil writes "Hi, I'm" while Jay rides in with his hand up, and
   then it turns over once in the air, gets as small as a pencil, and he has it.
   `TIME` in `motion.ts` has every moment of it. A press, a key, the wheel or a finger ends
   it, even while it is still loading.
3. After 2000 ms without the scene the visit gets the photograph.
4. Pointing at a letter plays its act once, to the end, and fills the page with
   its colour (`name.ts`, `stage.ts`). The ball, the "Scroll" button and "Work"
   all go down.
5. The first 1.6 screens of scroll are the way down, `DOWN` in `motion.ts`. The
   ball comes down three steps over "Enough / about / me" and is the full stop.
   Then it lands on the lens, and the lilac it leaves is the first chapter's.
6. In quiet moments after the intro the scene takes a cut-out picture of each
   chapter's toy (`photo.ts`). They fall into the chapters with the scroll and
   become the drawings there (`dropins.ts`).

`HeroStill.tsx` is a photograph of the scene with the same words over it. It is
shown when there is no WebGL 2, when the browser would have to draw it in
software, on Save-Data, when the 3D is late, and if the graphics context is lost.
With reduced motion the 3D draws one settled frame and stops, and the hero is one
screen tall.

## Where it departs from the prototype

- **An act is always played to the end.** The prototype snapped back when the
  pointer left.
- **The plane flies home again** rather than vanishing and starting over.
- **The camera steps back at the end of the way down**, so the whole sentence is
  on the screen once before the ball covers it.
- **The g of "Enough" stands on its tail** like the letters beside it.
- **The ball follows the scroll and has no smoothing of its own.** Lenis has
  already done that, and twice is late.
- **Upright, a ruler holds up the shelf.** The pencil is in his hand.

## How Jay is made

Drawn as distances, not as a model file: `figure.ts` says how far any point is
from him, and `mould.ts` finds the surface and takes its normals from the same
sum, so he is smooth however few triangles he has. That runs in the worker.
`boy.ts` paints the parts, puts his glasses on and works out where his elbows go,
and `rider.ts` is everything he does. The pencil follows `grip`, an empty thing in
his fist: `scribe.ts` flies it there and then holds on.

## What cost the most to find

- **An object for every point is slow.** `Pile` in `kit.ts` turns and paints in
  plain numbers. With a `Vector3` for each, joining things together took twice as
  long on a slow phone, before the first frame.
- **The worker is two workers.** The letters and Pinch are in one, the globe and
  Jay in the other, and they run at the same time.
- **The number of lights never changes.** A lamp inside a hidden letter was one
  lamp fewer, so every shader was made again as each letter came up: half a
  second, twice, in the middle of the intro. The lamps are beside the letters
  and follow them.
- **The kilometres are written into the text that is there.** Replacing it made
  the browser go over every style on the page once a frame, because of the
  `:has()` rules, and took a slow phone from 50 frames a second to 12.
- **Everything is drawn once before it is shown**, and what is off screen is left
  out again afterwards.

## Every shape of screen

The name stands between two things that are set in pixels: the row along the top
and the words under the stage. `src/components/comic/frame.ts` measures both and
works out how big a unit of the scene can be and how far to raise it. The still
picture uses the same sum, so it is laid out exactly like the scene.

Under 336 pixels of height, which is a phone on its side with the browser's bars
showing, the small lines go and the four titles stay. They are still there for a
screen reader. Checked from 280x653 to 3440x1440, with both the scene and the
picture.

## Measured

Snapdragon X laptop, headless Chrome on the real graphics card, production build.

| | |
|---|---|
| Download | 193 kB gzip with `three` and the worker, budget 195 |
| At rest, laptop | 82 calls and 212k triangles, budget 180 and 240k |
| The most on the way down | 109 calls and 239k triangles |
| Ready after the page appears, never visited | 0.6 to 0.7 s |
| Same, phone with the CPU slowed 4 times | 0.9 to 1.2 s |
| Intro, at rest, pointing, all the way down and up | 57 to 60 fps |
| Same, phone with the CPU slowed 4 times | 56 to 60 fps |

The times and frame rates are from before Jay was on it. With and without him were
then measured in turns, on a busier machine, and there was nothing between them.

These are emulated phones. It has not been timed on a real one.
