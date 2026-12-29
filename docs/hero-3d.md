# The 3D cover

The homepage opens on "Hi, I'm JAY.", and the name is a house. Each letter is a
hollow room about one project, with a toy in it that acts the project out. The
full brief is Jay's `HERO-3D-BRIEF_1.md`, and the round after it is
`HOME-POLISH-BRIEF.md`. Neither is in this repo. This file records what was
built, where it departs from them, and what it measured.

| Letter | Project | What is inside |
|---|---|---|
| J | Healthy Switch | a burger that opens, and a wall switch that is day and night |
| A | Friction | a sieve, with complaints falling in as speech bubbles and nuggets coming out |
| Y | Headroom | a banknote whose nose grows, and coins |
| . | Bumper | a "buy?" button, with Pinch sitting on it |

## How a visit goes

1. `App.tsx` asks for the homepage and, if the browser can do it, for the 3D
   chunk and the shapes at the same time (`fetch.ts`). The first paint is night
   with a light switch on it, drawn flat, by a few lines in `index.html` that run
   before any of the site's own code. `Boot.tsx` takes over from those, and the
   3D switch from that, all three the same size in the same place.
2. First visit of a session: a 5 second flight. The switch goes on and the camera
   passes through all four rooms, each dark until it gets there. The sun comes
   up, Pinch lands and the letters hop, and the pencil writes "Hi, I'm" and goes
   back to leaning (`scribe.ts`). A press, a key, the wheel or a finger settles
   it, even while it is still loading.
3. After 2000 ms without the scene the visit gets the photograph.
4. Looking at a letter fills the page with that project's colour (`flood.ts`).
   Choosing it flies in and lands on that project's page, which is already that
   colour. Scrolling flies into the J.
5. Soon after the intro, one per quiet quarter of a second, the scene takes a
   cut-out picture of each toy (`photo.ts`). They fall into the chapters with
   the scroll and become the drawings there (`dropins.ts`). Without a picture,
   or with reduced motion, the drawings are simply there.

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

- **The words that came in after 600 ms are gone.** The flat switch fills that
  moment.
- **`--wrote`, not `--ink`,** is how much of "Hi, I'm" is written: `--ink` is
  the text colour.
- **On a phone a toy waits for its frame.** Two of the four land in the second
  frame, and at the brief's timing a link left them hanging over the title.
- **The cut-outs' shadow is not the canvas's own blur.** That one froze the page
  for a third of a second the first time it was used.
- **The rule that dissolves one page into the next is in the head of
  `index.html`.** From the stylesheet it worked one time in four.

## Measured

Snapdragon X laptop, headless Chrome on the real graphics card, production build.

| | |
|---|---|
| Download | 180 kB gzip with `three` and the worker, budget 195 |
| Drawn each frame, laptop | 88 calls, 247k triangles, budget 180 and 270k |
| Drawn each frame, phone | 88 calls, 143k triangles, budget 160k |
| Ready after the page appears, never visited | 1.2 to 1.6 s |
| Ready after the page appears, visited before | 0.5 to 1.0 s |
| Same, first visit, phone with the CPU slowed 4 times | 0.8 to 1.8 s |
| Intro, at rest and with the mouse moving | 57 to 60 fps |
| Scrolling through the chapters, toys falling | 58 to 60 fps after the first time down |

- In a browser that has never seen the site, the first scroll catches once, for
  0.3 to 0.4 s, as the first page slides up. It is Chrome preparing to paint the
  page, not the 3D, and the cover before this one did the same. The second time
  it does not.
- There is one more catch of about 0.1 s, once, when the first cut-out is made.
- These are emulated phones. It has not been timed on a real one.
