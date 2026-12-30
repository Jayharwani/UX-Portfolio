# CLAUDE.md

Project instructions for Claude Code. Read this before touching anything.

## The homepage is the comic (read this first)

Since December 2026 the route `/` renders `HomeComic.tsx`: a comic with a blue
crab called Pinch, a 3D cover, four project pages that slide over one another
and a night office at the end that the visitor finishes. The dark homepage before
it (Resolve, and the ones before that) was deleted on 2026-12-29, with its
stylesheets, scripts and briefs. It is in git history up to `b944303` and is not
coming back.

What is particular to the comic:

- **Colours are the tokens on `.cx` in `src/styles/comic.css`**, or a mix of two
  of them. `src/hero3d/paint.ts` holds the one other copy, because WebGL cannot
  read a stylesheet, and `scripts/check-tokens.mjs` fails if they disagree.
- **Type is Shrikhand (`--show`) and Baloo Bhai 2 (`--talk`).**
- **GSAP and the stylesheet never animate the same property of one element.**
- **The cover's copy is fixed**, and is all in `Signs.tsx`, `speech.ts` and
  `Hero.tsx`. 12,389 km is the number Jay gives in the film. No project is named
  or shown on the cover. The brief behind it is summarised in `docs/hero-3d.md`.

### The 3D cover, `src/hero3d/`

"Hi, I'm Jay.": J is a product designer, A is a coder, Y is a human, and the full
stop is a ball that Pinch is holding still. It opens the page by dropping off the
lens, and ends the cover by rolling away: down a chute, through a pipe and along a
shelf, where the first chapter opens out of it. Jay is a toy who writes the greeting
with a pencil bigger than he is, vaults onto the hook of the J and catches it.

- It is a separate chunk plus `three` and a worker, about 193 kB gzip together,
  budget 195, and draws at most 236k triangles, budget 240k. The download is
  nearly full: something has to come out before anything else goes in. `fetch.ts` asks for it alongside the homepage. **It has 2000 ms to
  be ready**; after that the visit gets `HeroStill.tsx`, and one is never swapped
  for the other while somebody is reading.
- **`motion.ts` has every moment**: `TIME` for the intro, `DOWN` for the way down.
- **The fallback is two photographs of the scene.** Change how the scene looks
  and they are out of date: `npm run build && npm run preview`, then
  `node scripts/stills.mjs`, which also takes the share card and prints where the
  words go for `.cx-still` in `comic-cover.css`.
- `make.worker.ts` builds the letters, the globe, the words and Pinch's shell, in
  two workers at once. **Nothing it imports may import `three`**, or the worker
  carries a second copy of it. Do
  not call `computeVertexNormals()` on what `puff.ts` returns: the normals are
  relaxed on purpose.
- **Jay is `face.ts` and `boy.ts` (his parts), `ride.ts` (his way through the air),
  `pose.ts` (how he holds himself) and `jay.ts` (all of it, once a frame).** There
  is no model file. The pencil is one object from the sky to his hand: never swap
  it, hide it or stop it. He is a child of the J, so he squashes and stretches
  with it.
- **Every solid thing shares one material**, `toy()` in `kit.ts`. A second kind
  of material is another shader to compile, and that is spent out of the 2000 ms.
- **Never hide or add a light.** One more or one fewer and every shader is made
  again, which is half a second on the spot. Turn it down to 0.
- **Nothing may add or remove a node in the page once a frame.** With the
  `:has()` rules in the stylesheets that restyles all of it. Write into the text
  that is there, as the kilometres do.
- `light.ts` is baked by `scripts/bake-light.mjs`. Do not edit it by hand.
- **`src/components/comic/frame.ts` decides how big the scene is.** It measures
  the top row and the words under the stage and gives the scene what is left, so
  a size of type changed in the stylesheet cannot make them collide. The camera
  and the photograph both ask it. Look at 320x568, 375x553, 390x844, 750x342,
  768x1024, 1366x768 and 2560x1080 after moving any of it: a phone with its
  browser bars showing is a good deal shorter than the phone.
- **Upright, JAY is on one line, in letters twice as tall** (`lettersFor` in
  `letters.ts`), and everything else is centred. Jay asked for that: do not stack
  the name. `upright()` in `frame.ts` is the only thing that decides which it is.
- **From 1800px across, sizes are in `--u`** in `comic.css`, which is a hundredth
  of the width until the screen is mostly wide, and then goes by the height.
- **The intro plays on every load and every refresh**, and a refresh always
  starts from the top. Jay asked for that. It does not play on the way back from
  a case study, or on a link to one project. The script in `index.html` decides
  and leaves `data-intro` on the page for `wantsIntro()` in `visit.ts`.
- **The first paint is lilac when the intro is coming and yellow when it is
  not**, painted by that script and by `App.tsx` before there is a stylesheet.
  The token check covers the two colours.
- **The way down is a ride and not a scroll.** The scroll says where the ball is
  going and `roll.ts` how fast it gets there, so one hard flick is still four
  seconds. `way.ts` is the shape of the run, `run.ts` what it is made of. Do not tie
  the ball straight to the scroll.
- **The first chapter is already there, on top of the cover, and is seen through a
  round window** that is the ball (`src/components/comic/porthole.ts`). It is
  hidden with `visibility` as well as cut away, or a keyboard could reach it. It
  does not move, so nothing about it may go by where it is on the screen: use
  `whenOpen()`.
- **`coat.ts` paints that chapter once, unseen, while the cover rests.** Without it
  the window stops for more than a second on its way open, the first time anybody
  comes. If a new kind of thing goes into chapter 1, time the first ride of a new
  browser profile again.
- **The toys in the chapters are photographs of toys**, built in `toys.ts`, which is a chunk of its own, taken by `photo.ts`
  while nothing else is happening and dropped in by `dropins.ts`. No canvas
  `shadowBlur` or `filter`: the first use stops the page for a third of a second.
- **Nothing off screen may start work on load.** The cover has 2000 ms and every
  other part of the page is spending the same ones.
- The loop is on gsap's ticker, after Lenis, and off it whenever the hero is off
  screen or in a hidden tab. `.cx-surface` is what it watches: the stage itself
  is sticky and never leaves.

### The office at the end, `src/office/`

"There's a JAY-shaped hole in your team." Somebody drags him in, or taps him, and
the lights come on. `docs/hero-3d.md` has the whole of it.

- **It is a second canvas, and only one of the two ever draws.** The code is a chunk
  of its own, asked for a screen and a half before it is needed, through
  `openOffice()` in `mountHero.ts` so that it shares the cover's code.
- **It is not opened in the middle of a scroll.** Making a canvas stops the page for
  a fifth of a second, so `mountNight.ts` waits until the page is still.
- **`plan.ts` has the measurements and the moments**, `carry.ts` how he moves,
  `hand.ts` what somebody is doing to him. He is a real `<button>` that is kept on
  top of him, so a keyboard can put him in and take him out.
- **Its words are in `Hello.tsx` and `TEAMS` in `src/data/projects.ts`**, and are
  Jay's. Do not add claims or numbers to them.
- **Its fallback is two pictures with nothing behind them**, `night-wide.webp` and
  `night-tall.webp`: `node scripts/stills.mjs night`.

## The Headroom case study, `/headroom`

It is not built from `CaseShell`. It is one page around the app's own 3D shape, and
`docs/headroom-case.md` has the whole of it.

- **All of its styles are under `.hr-case`**, in `headroom.css` and
  `headroom-phone.css`, with its own type and colours, which are the app's.
- **The scroll picks the moment and springs move it.** Every moment has to be able
  to begin from any other, and nothing is drawn while the reader is still.
- **Its words are in `src/components/headroom/content.ts`** and are Jay's.
- **It shares the homepage's `three` chunk.** Importing anything new from `three`
  there grows the cover's download, which is nearly full.

## What this is

Jay Harwani's portfolio (jayharwani.com): the comic homepage, three case studies
that are routes here, and an about page.

There are **four projects**, in this order: Healthy Switch, Friction,
Headroom, Bumper. Signal was removed in November 2026 and is not coming back.
Healthy Switch is the only one whose case study is not a route on this site: it
is published with the prototype it describes, so its page opens an absolute URL
in a new tab. `isOffsite()` in `src/data/issues.ts` decides that from the href,
not from a flag.

## Where the films live, and why not here

The hero's sixty-second film exists as two cuts — `jay-60.mp4` (1920x1080)
and `jay-60-tall.mp4` (1080x1920, a separate edit for phones held upright) —
and **neither is in this repository**. They are served from
`https://jayharwani.github.io/media/`, which is the `Jayharwani/media` repo
published through GitHub Pages.

**This host cannot serve byte ranges.** Cloudflare Workers static assets
answer a `Range` request with `200` and the whole file, and there is no
`Accept-Ranges` header. A video player needs ranges to seek, so on the site's
own host, dragging the scrubber forward past whatever had buffered never
resolved — measured at every speed from unthrottled down to 3 Mbps — and even
a ten second nudge cost twelve seconds on 4G. Backward seeks into
already-downloaded video were fine. GitHub Pages returns `206 Partial
Content`, so seeking works there.

The posters stay in `public/`: they are tens of kilobytes, nothing seeks them,
and a local poster is on screen while the film is still opening a connection to
the other origin.

**Anything large enough that somebody will scrub it does not belong in
`public/`.** The 25 MiB per-asset cap is the second reason; a file over it
fails the deploy outright.

## Stack

- React + TypeScript + Vite
- Plain CSS (CSS custom properties) for the homepage. **Do not introduce
  styled-components, CSS-in-JS, or a UI kit.**
- **The homepage runs GSAP, Lenis and three.** `three` is a separate chunk.
- **Still banned on the homepage:** scroll-jacking, ScrollSmoother, and any
  transform-based smooth-scroll wrapper. Lenis animates the real window scroll
  position and adds no wrapper, which is why `position: sticky` still works.
- **Case studies use `motion` and `lucide-react`**, lazily, through their own
  route chunks. They never reach the homepage bundle. Do not import `motion`
  from homepage code; the homepage animates with GSAP.
- **Dependencies are the nine in `package.json` and no more**, without asking:
  delaunator (Pinch, in the 3D cover), gsap, lenis, lucide-react, motion, react,
  react-dom, react-router, three. `scripts/check-deps.mjs` holds the list.
- **Tailwind IS used, by the case studies.** Removing it breaks them. The
  homepage uses plain CSS only.
- **`src/index.css` is downloaded by everybody**, on every page. It holds what
  the case studies share and nothing else; 72 kB of dead homepages came out of it
  in December 2026. A rule for one page goes in that page's own stylesheet.
- Fonts come from Google Fonts and Fontshare, in one link in `index.html`. Adding
  a family there makes that file bigger for everybody. Headroom's is in
  `src/assets/fonts/` and is only downloaded by its own page.

## Hard rules

1. **Performance.** Animate only `transform`, `opacity`, `filter`, and canvas.
   Never animate `width`, `height`, `top`, or `left` in a loop.
   Cap canvas DPR at 2. Pause the render loop on `document.hidden`.
   Target 60fps on a 2019 laptop.
2. **No debug code in production.** No `console.log`, no commented-out blocks,
   no `TODO` left in shipped files.
3. **Scroll observation uses IntersectionObserver**, never a `scroll` event
   listener for reveals. Lenis owns scroll on the homepage. Two smoothing curves
   on one page makes the scene lag the type by a different amount at every
   scroll speed, which reads as the canvas being detached from the page.
4. **Native scroll stays native.** Smoothness comes from lerping the scroll
   *value*, not from moving the page.
5. **`prefers-reduced-motion` is not optional.** Every animated element needs a
   collapsed state. The intro is skipped entirely under reduced motion.
6. **Locked palette on the homepage**: the tokens on `.cx`, and mixes of them.
   `scripts/check-tokens.mjs` checks the copy WebGL needs.
7. **A case study is themed by its own product, not by the template.**
   `CaseShell` takes `theme="light" | "dark"` and a named accent. Headroom has
   a page of its own, in the running app's colours and type. When adding a
   theme, re-point the existing tokens rather than writing new rules per
   component, and re-run the contrast audit: ink on paper needs more alpha
   than paper on ink to reach the same ratio.
8. **Accessibility.** Visible focus rings, real `<a>` elements for links, no
   text under 10.5px, no interactive element under 24×24px.

## Working style

- Build one section at a time and look at it at every size before the next.
- Extract shared logic into `src/lib/` and `src/hooks/`. Do not inline the
  canvas engine into a component.
- Keep components under ~150 lines. If one grows past that, split it.
- Clean up every `requestAnimationFrame`, `IntersectionObserver`, and event
  listener in the `useEffect` return. Leaks here cause the page to slow down
  after route changes.
