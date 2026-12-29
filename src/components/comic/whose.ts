import { ISSUES, type Issue, type IssueKey } from "../../data/issues";

/* Which project lives in which letter of his name. The full stop counts. */

export type Letter = "J" | "A" | "Y" | "dot";
const HOME: Record<Letter, IssueKey> = { J: "healthy", A: "friction", Y: "headroom", dot: "bumper" };
export const LETTERS = Object.keys(HOME) as Letter[];
export const projectOf = (letter: Letter): Issue => ISSUES.find((i) => i.key === HOME[letter])!;

/** everything on the cover a keyboard can reach, in the order it does */
export const SPOTS = [...LETTERS, "switch", "pinch"] as const;
