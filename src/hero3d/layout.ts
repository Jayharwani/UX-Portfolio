/** Where everything goes for a given size of canvas, in world units. The sea is
 *  at y = 0 and the letters stand at z = 0. */
export interface Layout {
  width: number;
  height: number;
  portrait: boolean;
  short: boolean;
  /** how much of the world is in view at the letters */
  viewWidth: number;
  viewHeight: number;
  /** how far back the camera is once the lens has opened */
  rest: number;
  sun: { radius: number; y: number };
  clouds: [x: number, y: number, z: number, size: number][];
  title: {
    /** which glyphs are on which row, from and up to */
    rows: [number, number][];
    width: number;
    top: number;
    /** radius of the arc the letters stand on */
    arc: number;
  };
  boat: number;
}

export function layoutFor(width: number, height: number): Layout {
  const portrait = width < height;
  const short = !portrait && height < 480;
  const viewHeight = portrait ? 10.2 : 9.1;
  const viewWidth = (viewHeight * width) / height;
  const rest = viewHeight / 2 / Math.tan(Math.PI / 12);
  /* past the shape of a phone the letters stop growing, or on a tablet held
     upright the second row lands on Pinch */
  const upright = Math.min(width / height, 0.5625);
  /** half of what is visible at a depth */
  const side = (z: number) => (Math.min(viewWidth, 20) / 2) * ((rest - z) / rest);
  return {
    width,
    height,
    portrait,
    short,
    viewWidth,
    viewHeight,
    rest,
    sun: portrait ? { radius: 8.2, y: 6.4 } : { radius: 11.5, y: 5.4 },
    clouds: portrait
      ? [[-(viewWidth / 2 + 0.08) * ((rest + 9) / rest), 5.6, -9, 0.017]]
      : [
          [-0.775 * side(-9), 2.9, -9, 0.021],
          [0.755 * side(-12), 3.5, -12, 0.026],
        ],
    title: {
      rows: portrait
        ? [
            [0, 7],
            [8, 12],
          ]
        : [[0, 12]],
      width: portrait ? viewHeight * upright * 0.84 : short ? viewWidth * 0.52 : Math.min(viewWidth * 0.72, 13),
      top: portrait ? 5.75 - Math.max(0, upright - 0.47) * 6 : short ? 4.5 : 4.55,
      arc: portrait ? 1e4 : 17,
    },
    boat: portrait ? 0.0062 : short ? 0.0058 : 0.0066,
  };
}
