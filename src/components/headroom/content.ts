/* --------------------------------------------------------------------------
   THE WORDS OF THE HEADROOM CASE STUDY.

   They are Jay's, from the brief, and were checked on 2026-12-30: 43 of 100 in
   the CFPB's report, 12 billion in the NCLC's and 48 percent in Debt.com's; the
   sample money in the app's src/logic/sample.ts, where (2,500 - 1,305) / 14 is
   85; and the ten numbers on a photograph of the old home screen.
   -------------------------------------------------------------------------- */

export const LIVE = "https://headroom-opal.vercel.app/";
/** a link that opens beside this page and not over it */
export const away = { target: "_blank", rel: "noopener noreferrer" };
export const TITLE = "Headroom case study, Jay Harwani";
export const ABOUT = "Headroom is a money app that answers with one number: what you can spend today. Designed and built by Jay Harwani.";

/** the question, and its three answers */
export const BEATS: [title: string, line: string][] = [
  ["Can I spend this?", "Headroom is a money app that answers with one number: what you can spend today."],
  ["Your bank says yes.", "It shows $2,500 and nothing else."],
  ["Your rent says no.", "Rent, wifi and phone take $1,305 before payday."],
  ["Headroom says $85.", "What is left, shared over the 14 days until payday."],
];

export interface Step {
  name: string;
  title: string;
  /** what it does */
  what: string;
  /** why it matters. The first two have a large number there instead */
  why?: string;
  count?: string;
  /** how long it lasts, in units of 40 hundredths of the screen */
  span: number;
}
export const STEPS: Step[] = [
  { name: "Before", title: "My last version showed\u00a0ten numbers.", what: "All of them correct. None of them the answer.", count: "numbers on one screen", span: 0.8 },
  { name: "Before", title: "The answer was there. I had made it small.", what: "$87 a day, in small text. So I cut the other nine.", count: "number that answers the question", span: 0.8 },
  { name: "Today", title: "One number, one sentence, one button.", what: "The bills wait below until you scroll.", why: "People check this in a shop, in a hurry. That is no time for math.", span: 1 },
  { name: "When money is tight", title: "The shape changes before you read a word.", what: "Nine sides when you are fine, six when money is low, four when a bill will not clear.", why: "Color alone fails people who cannot see it. Form, color and words say the same thing.", span: 1.35 },
  { name: "Where it comes from", title: "Tap the shape and it opens.", what: "Your account, your bills, your days. Only when you ask.", why: "People trust a number they can check.", span: 1 },
  { name: "Add spend", title: "You see the effect before you spend.", what: "Type an amount and the shape shrinks to what will be left.", why: "Reports come too late. This answers while you can still change your mind.", span: 1.1 },
  { name: "Setup", title: "Three questions, then it works.", what: "Your balance, your payday, your bills.", why: "No sign-up, no bank login. An app should give something before it asks for trust.", span: 0.9 },
  { name: "Spending", title: "Everything else stays quiet.", what: "A plain look back at the week. Any entry can be changed or undone.", why: "One loud thing per app. The rest uses patterns people already know.", span: 0.9 },
];

/** where each step begins, and where the last one ends */
export const EDGES = STEPS.reduce((a, s) => [...a, a[a.length - 1] + s.span], [0]);
/** how much scroll the screens take, in hundredths of the screen */
export const TRAVEL = EDGES[STEPS.length] * 40;

export const SOURCES: [name: string, href: string][] = [
  ["CFPB, 2023", "https://www.consumerfinance.gov/about-us/newsroom/cfpb-issues-report-showing-many-americans-are-surprised-by-overdraft-fees"],
  ["NCLC, 2026", "https://www.nclc.org/overdraft-and-nsf-fees-rise-above-12-billion/"],
  ["Debt.com via GCN, 2026", "https://gcn.com/paycheck-to-paycheck-living-falls-points/20583/"],
];

export const STACK: [tool: string, line: string][] = [
  ["Material 3 Expressive", "Color roles, type, springs and shapes"],
  ["Claude, Claude Code", "Drafted specs and wrote the code. I set the problem, cut features and made the calls"],
  ["React, Vite", "An installable app that works offline"],
  ["three.js", "The shape, made in code with no 3D files"],
  ["IndexedDB", "Your numbers stay on your phone"],
];
