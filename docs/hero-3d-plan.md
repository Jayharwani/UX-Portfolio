# 3D hero: integration plan (phase 0)

The brief is `HERO-3D-BRIEF.md`. This file records what it meets in this repo.
Branch `home-comic`. Nothing here is on the live site.

## Files the hero touches today

| File | What it does | What happens to it |
|---|---|---|
| `src/components/comic/Hero.tsx` | The 2D hero: sun, headline, boat, Pinch, water, tagline, film, `.cx-below` | Its settled picture becomes `Hero2D.tsx`, the fallback, with the new copy. `Hero.tsx` keeps the shared DOM and picks 3D or 2D |
| `src/components/comic/intro.ts` | The paper-folding intro and the once-per-session rule | Removed in phase 3. The session rule moves to `Hero3D.tsx` |
| `src/components/comic/turn.ts` | Lenis, every ScrollTrigger, page stacking | Only the `.cx-below` tween changes |
| `src/styles/comic-cover.css` | `.cx-hero`, `.cx-stage`, title, boat, bubble, deck, `.cx-below`, and the card stacking | Hero rules change. Card rules do not |
| `src/styles/comic.css:180` | Hides the nav during the intro | Removed: the nav shows from the first frame |
| `src/components/HomeComic.tsx`, `index.html` | Page title | New title |
| `scripts/check-deps.mjs` | Allowed packages | `delaunator` added |

**Shared, so they must survive the cleanup:** `afloat.ts`, `lib/sea.ts`,
`Boat.tsx`, `Letters.tsx` and `Pinch.tsx` also draw the contact page, and Pinch
is in the project toys. Only `FOLDS`, the sheet and the `held`/`tide` state in
them belong to the old intro.

## The scroll timeline

| Trigger | Range now | Range after |
|---|---|---|
| `dive` (new) | none | scroll 0 to 100vh |
| `.cx-below` | 44 to 78vh | `dive` 0.55 to 0.88 |
| First card's edge enters the screen | 72vh | 115vh |
| First card has landed | 172vh | 215vh |
| Titles, frames, scenes, stacking, contact | relative to each card | unchanged |

The hero section has to grow from `100svh + 172vh` to `100svh + 215vh`.
Otherwise the first card slides over "It's Friday. Here's what popped." before
the line has finished fading in, and `dive = 1` is never seen.

## Faults in the appendix code to fix while porting

1. **The loop never stops off screen.** In `mountHero.js` the line
   `if (!visible) return;` sits inside the comment before it, so it never runs.
2. **Clicks anywhere on the page reach the hero.** The listeners are on
   `window` and the canvas stays pinned behind the project cards, so using a toy
   further down could pop a balloon nobody can see. They move to the stage.
3. **Resizing rebuilds everything every time.** Section 12 asks for a rebuild
   only when the layout class changes, and none for an address bar.
4. **At 360px the tagline takes four lines, not three.** It needs a smaller size
   below 380px.
5. **The worker must not import `three`,** or a second copy of it breaks the
   190 KB budget. `puff()` is plain arithmetic and ports to plain arrays.

## Measured on the preview

Snapdragon X laptop, Chrome at its default settings.

| View | Intro | At rest | Mouse moving | Building the scene |
|---|---|---|---|---|
| 1440 x 900, 1x | 60 fps | 60 fps | 60 fps | 0.9 s |
| 1440 x 900, 2x | 60 fps | 60 fps | 60 fps | 1.2 s |
| 390 x 844, 3x, CPU slowed 4 times | 60 fps | 59 fps | n/a | 2.5 s |

Bundle: 176 KB gzipped. Sky, sun and deep sea sample as exactly `#ffc93c`,
`#ffe08a` and `#0f6f8a`.

**Risk:** on a slow phone the scene misses the 1200 ms limit in section 13, so
that visit would get the 2D hero. The lighter phone mesh in section 13 should
close most of the gap. To be measured in phase 5.

## Not covered by the brief

- The share image and its description still show the old sphere and the old line.
- The old, unused homepage (`HomeResolve.tsx`, `components/resolve/`,
  `components/v2/`) still contains the old lines. It goes when the new page is
  approved for the live site.
