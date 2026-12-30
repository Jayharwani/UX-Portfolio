import type { Spring } from "./spring.js";

export type Pose = Partial<
  Record<"x" | "y" | "z" | "s" | "rx" | "ry" | "rz" | "close" | "cut" | "w0" | "w1" | "w2" | "tx" | "ty" | "r" | "g" | "b", number>
>;

/** A piece of the shape. `out` pushes it away and `lift` raises it. */
export interface Slice {
  out: Spring;
  lift: Spring;
  dock: Spring;
  size: Spring;
  dx: number;
  dy: number;
  ds: number;
  a0: number;
  a1: number;
  /** where its middle is on the screen */
  at?: number[];
}
export interface SliceSpec {
  share: number;
  color: string;
}

/** The hundred small ones. Everything is in pixels, from the top of the section. */
export interface Field {
  x: number;
  y: number;
  gap: number;
  /** the size of the one they all start as */
  big: number;
  /** where the section is on the screen */
  oy: number;
  /** the grid is far enough up the page for them to turn over */
  want?: boolean;
  open: Spring;
  turn: Spring;
  m: { setColorAt(i: number, c: unknown): void };
  a: unknown;
}

/** What the 3D stage and the flat one both do. */
export interface StageLike {
  p: Record<keyof Required<Pose>, Spring>;
  slices: Slice[];
  /** springs that belong to the page, stepped with the others */
  more: Spring[];
  /** called when the springs have moved and before anything is drawn */
  before?: () => void;
  /** called when it has been drawn */
  subs: (() => void)[];
  /** the section it is in has been scrolled by this much */
  oy: number;
  f?: Field;
  on?: boolean;
  color(c: string, now?: boolean): void;
  resize(w: number, h: number): void;
  setSlices(list: SliceSpec[]): void;
  move(pose: Pose, stiffness?: number, damping?: number): void;
  jump(pose: Pose): void;
  wake(): void;
  draw(): void;
  dispose(): void;
}

export class Stage implements StageLike {
  constructor(canvas: HTMLCanvasElement);
  p: StageLike["p"];
  slices: Slice[];
  more: Spring[];
  before?: () => void;
  subs: StageLike["subs"];
  oy: number;
  f?: Field;
  on?: boolean;
  r: { compileAsync(scene: unknown, camera: unknown): Promise<unknown> };
  scene: unknown;
  cam: unknown;
  field(bad: number): void;
  color(c: string, now?: boolean): void;
  resize(w: number, h: number): void;
  setSlices(list: SliceSpec[]): void;
  move(pose: Pose, stiffness?: number, damping?: number): void;
  jump(pose: Pose): void;
  wake(): void;
  draw(): void;
  dispose(): void;
}
