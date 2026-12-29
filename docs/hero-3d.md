# The 3D cover

The homepage opens on "Hi, I'm JAY.", and the name is a house. Each letter is a
hollow room about one project, with a toy in it that acts the project out. The
full brief is Jay's `HERO-3D-BRIEF_1.md`, which is not in this repo. This file
records what was built, where it departs from the brief, and what it measured.

| Letter | Project | What is inside |
|---|---|---|
| J | Healthy Switch | a burger that opens, and a wall switch that is day and night |
| A | Friction | a sieve, with reviews falling in and nuggets coming out |
| Y | Headroom | a banknote whose nose grows, and coins |
| . | Bumper | a "buy?" button, with Pinch sitting on it |

## How a visit goes

1. `App.tsx` asks for the homepage and, if the browser can do it, for the 3D
   chunk and the shapes at the same time (`fetch.ts`). The first paint is night.
2. First visit of a session: a 4.6 second flight. The switch goes on, the camera
   passes through all four rooms, the sun comes up and Pinch lands. A press, a
   key, the wheel or a finger settles it, even while it is still loading.
3. After 600 ms without the scene, the words fade in on the night. After 2000 ms
   the visit gets the photograph.
4. Choosing a letter flies into it and lands on that project's page. Scrolling
   flies into the J, whose wall is the colour of the first page.

`HeroStill.tsx` is a photograph of the scene with the same words and four real
links. It is shown when there is no WebGL 2, when the browser would have to draw
it in software, on Save-Data, when the 3D is late, and if the graphics context is
lost. With reduced motion the 3D draws one settled frame and stops, and a letter
goes straight to its page.

## Where it departs from the prototype

- **One material instead of nineteen shaders.** The prototype took 5.6 s to start
  on the same laptop, nearly all of it compiling.
- **The light is baked** rather than rendered at the start of each visit.
- **The A's hole is open.** Its legs were re-cut so the sky shows through.
- **"Pick a letter" moves about on upright screens.** There is less floor under
  the letters the squarer the screen is, and it was landing on the Y.

## Measured

Snapdragon X laptop, headless Chrome on the real graphics card, production build.

| | |
|---|---|
| Download | 172.6 kB gzip with `three` and the worker, budget 195 |
| Drawn each frame, laptop | 79 calls, 239k triangles, budget 180 and 270k |
| Drawn each frame, phone | 79 calls, 139k triangles, budget 160k |
| Ready after the page appears, never visited | 1.2 to 1.6 s |
| Ready after the page appears, visited before | 0.7 to 0.8 s |
| Same, first visit, phone with the CPU slowed 4 times | 1.4 s |
| Intro, at rest and with the mouse moving | 57 to 60 fps |

- In a browser that has never seen the site, the first scroll catches once, for
  0.3 to 0.4 s, as the first page slides up. It is Chrome preparing to paint the
  page, not the 3D, and the cover before this one did the same. The second time
  it does not.
- These are emulated phones. It has not been timed on a real one.
