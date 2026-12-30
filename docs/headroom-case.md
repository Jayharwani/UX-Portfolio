# The Headroom case study

`/headroom` is about one question, "Can I spend this?", and the app's own 3D shape
answers it. The full brief is Jay's `headroom-case-study.md`, which is not in this
repo, and it came with a finished page to match. This file records what was built,
where it departs from that page, and what was checked.

## How it goes

| | Ground | What happens |
|---|---|---|
| `#ask` | mint, held for 1.2 screens | $2,500. The rent and the bills break off. What stays is $85 |
| `#why` | deep green | the shape becomes a hundred, and 43 of them turn coral |
| `#screens` | off-white, held for 3.1 screens | the old app's ten numbers fall off a phone, it turns over, and the shape is on every screen of the new one |
| `#tools` | green | what it is made with, and the real app, which starts when somebody asks |

- **The scroll picks the moment and springs do the moving.** The scroll is the
  browser's own and is never held or snapped. `mount.ts` reads it, `acts.ts` has
  what each moment looks like. Any moment can be begun from any other, because a
  link can jump: never write one that counts on the one before it.
- **When the reader is still, nothing is drawn.** `stage.on` is false within three
  seconds. Do not add anything that loops.
- **The order from back to front is in the head of `headroom.css`.** The shape is in
  front of the phone and behind the words. `.sky` is fixed and as tall as the
  screen without a phone's bars, and everything to read is laid out in the height
  with them. That is why there are two heights, `--tall` and `--short`.
- **`NARROW` in `mount.ts` and the media query in `headroom.css` are the same
  question.** Change both.
- `stage.js` and `spring.js` are the app's own code, and are JavaScript because of
  it. `flat.ts` is what the app draws without WebGL. It runs from the first frame,
  so there is always something, and is only shown when 3D is late, missing or lost.
- `three` is asked for after the words are on the screen. It is the homepage's
  chunk too: **importing anything new from it here makes the cover's download
  bigger**, and that has less than 1 kB to spare.
- The type and the icons are the app's, and are in the project: nothing is asked of
  another server until the real app is started.

## Where it is not the brief's page

- On a phone that page's two buttons were `fixed`, and stayed over every later
  section after a jump. Here they belong to the first moment.
- The shape is held to the phone while its section slides in and out. It drifted.
- "Wifi, phone" did not fit its piece. On small shapes it is beside the piece, at
  14px, and the shape grows once the buttons have gone.
- Phones on their side have a layout of their own.
- The phone's bars going away is not a new size, so nothing jumps.
- The Spending screen has its button, and Setup its arrow, as the live app does.
- Bars are moved and not made taller.

## The words

They are in `content.ts` and are Jay's. The facts were checked on 2026-12-30: 43
of 100 (CFPB), over $12 billion in 2025 (NCLC), 48 percent (Debt.com, by way of
GCN), and the sample money, where ($2,500 - $1,305) / 14 days is $85. There are no
user numbers yet, and the page says so. Do not add any.

## Its chapter on the homepage

It is the same story in the comic's hand: the bank says yes, the rent says no,
Headroom says $85. `SnapToy.tsx` is the app's trick, drawn: the bills break off and
what is left closes up. `public/comic/headroom.webp` is the live app without its
shape, and `headroom-shape.webp` is the shape, photographed on this page, so that
it can come out of the phone. If the app's first screen changes, take both again.
