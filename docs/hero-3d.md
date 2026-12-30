# The 3D cover

The homepage opens on "Hi, I'm Jay.", and it is about the person and not the
projects. Each letter is one thing Jay is and has something in it that says so.
The full briefs are Jay's `HERO-JAY-BRIEF.md` and `JAY-CHARACTER-BRIEF.md`, which
are not in this repo. It replaced a cover where each letter was a room about a project (`git log` before
`c84aa63`). This file records what was built, where it departs from the brief,
and what it measured.

| | Says | Has in it | Does, when pointed at |
|---|---|---|---|
| J | Product designer | a cursor, and a wall switch that is day and night | is taken by the corner, pulled too big and put right |
| A | Coder | two braces and a semicolon | loses its semicolon, falls over, gets it back |
| Y | Human | a globe and a suitcase | flies the plane from Ahmedabad to Baltimore, and counts |
| . | Scroll | Pinch, holding it still | nearly rolls away |

And on the hook of the J sits Jay, a vinyl toy with a laptop on his lap and in his
hand the pencil that wrote the greeting. He swings his legs, types, and follows
the pointer. Point at him or press him and the pencil goes up, round twice, and
back into his hand. He worries when Pinch nearly falls, and holds on when the J
is stretched. He belongs to the J, so whatever happens to that happens to him.

## How a visit goes

1. `App.tsx` asks for the homepage and, if the browser can do it, for the 3D
   chunk and the shapes at the same time (`fetch.ts`). The first paint is flat
   lilac, by a few lines in `index.html` that run before any of the site's own
   code: it is the ball, from no distance at all.
2. Every load and every refresh: 6.1 seconds. The ball drops off the lens, wakes
   each letter by landing on it, and stops at the end of the name. Pinch lands on
   top. Jay drops out of the sky on a pencil bigger than he is and writes "Hi,
   I'm" with it, kicking. He vaults off, turns over once above the greeting and
   lands sitting on the J. He pushes his glasses up with one hand and catches the
   pencil with the other, by which time it is the size of a pencil. `TIME` in `motion.ts` has every moment of it. A press, a key, the wheel or a finger ends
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
- **The greeting is a little further right** than the prototype has it, or he
  would be sitting with his hair in it.
- **He turns over round his middle, and a little higher**, so that neither his hair
  nor his feet go through the words. The camera makes room for that, `FLIP` in
  `frame.ts`, and on a phone it also keeps him under the top row. There
  he is a little bigger, and has further to come down.
- **Two lines the prototype lost.** The pencil never left his hand on a throw,
  because the lines that raised it were behind a comment. They are back.
- **The box round a selected J has no top left corner.** It went through his face.

## How Jay is made

Out of round things, like Pinch, and not from a model file. `face.ts` is his head:
the lenses of his glasses are the whites of his eyes, and his hair is on a joint
of its own that gets there a moment late. `boy.ts` is the rest of him. `limb.ts`
makes the soft tubes: the ones that keep their shape, like a lock of hair, and the
ones that are pulled again every frame, which are his arms and legs, so he has no
elbows.

What he does is in four files. `ride.ts` is the way through the air, his and the
pencil's, and knows nothing about what he looks like. `pose.ts` is how he holds
himself. `sparks.ts` is the streak, the ink where he catches it and the glint.
`jay.ts` puts them together, once a frame.

The pencil is one object from the sky to his hand. Its point is worked out from
the greeting's place on the page, which is how the ink comes out of the tip at
every width. The two ends of every curve are joined at the same speed (`glide` in
`motion.ts`), so nothing starts or stops at a join. The only two sudden things are
the landing and the catch.

## What cost the most to find

- **An object for every point is slow.** `Pile` in `kit.ts` turns and paints in
  plain numbers. With a `Vector3` for each, joining things together took twice as
  long on a slow phone, before the first frame.
- **The worker is two workers.** The letters and Pinch are in one and the globe in
  the other, and they run at the same time.
- **Jay is made on the page**, in about 50 ms on a phone. Things there are two of
  are made once, and the normals of his head come from a formula: three's
  `computeVertexNormals()` was a seventh of all of it.
- **His arms and legs are one mesh.** As four they were sent to the card and drawn
  one at a time, and again for their shadows, and a slow phone lost 5 frames a
  second to it. His hands, his shoes and the laptop cast no shadow.
- **One `ShapeGeometry` is 5 kB of download.** It brings a triangulator with it.
  The glint on his glasses is eight triangles written out by hand.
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

**Upright, the name is still on one line.** It used to be J and A on a shelf with
the Y under them, and nobody could read it as a name. The letters are as wide as
ever and twice as tall, `lettersFor` in `letters.ts`: their strokes are moved and
not stretched, so the lines are no fatter. The greeting and the globe share the
line above, the ball is tucked under the arm of the Y and in front of it, and
everything else is centred. Turning a phone round needs the other letters, so
`mountHero.ts` says so (`onTurn`) and `Hero3D.tsx` puts up a new scene, which takes
about a fifth of a second.

**A thumb nudges a page without meaning to.** Upright, the words and the film
button stay until 8.5% of a screen down and then go by themselves. They used to
fade with the scroll, and half faded words only looked broken.

Under 336 pixels of height, which is a phone on its side with the browser's bars
showing, the small lines go and the four titles stay. They are still there for a
screen reader. Checked from 280x653 to 3440x1440, with both the scene and the
picture.

## Measured

Snapdragon X laptop, headless Chrome on the real graphics card, production build.

| | |
|---|---|
| Download | 193 kB gzip with `three` and the worker, budget 195 |
| At rest, laptop | 79 calls and 201k triangles, budget 180 and 240k |
| The most on the way down | 107 calls and 227k triangles |
| Ready after the page appears, never visited | 0.6 to 0.7 s |
| Same, phone with the CPU slowed 4 times | 0.9 to 1.2 s |
| Intro, at rest, pointing, all the way down and up | 57 to 60 fps |
| Same, phone with the CPU slowed 4 times | 56 to 60 fps |

The times and frame rates are from before Jay was on it. The page with him and the
live one without were then measured in turns, and there was nothing between them:
58 to 60 fps on the slowed phone.

These are emulated phones. It has not been timed on a real one.
