/* The number on the shape. Digits roll, and everything else is only there. */

const DIGIT = /\d/;
const REEL = [..."0123456789"].map((n) => `<u>${n}</u>`).join("");

export class Figure {
  private big: HTMLElement;
  private cap: HTMLElement;

  constructor(
    readonly el: HTMLElement,
    private later: (f: () => void, ms: number) => void,
  ) {
    this.big = el.querySelector(".big")!;
    this.cap = el.querySelector(".cap")!;
  }

  private write(text: string) {
    const now = [...this.big.children] as HTMLElement[];
    this.big.classList.toggle("s", text.length > 4);
    if (now.length !== text.length || now.some((e, i) => DIGIT.test(text[i]) !== e.classList.contains("roll")))
      this.big.innerHTML = [...text].map((c) => (DIGIT.test(c) ? `<span class="roll"><b style="--d:${c}">${REEL}</b></span>` : `<span>${c}</span>`)).join("");
    else now.forEach((e, i) => e.classList.contains("roll") && (e.firstChild as HTMLElement).style.setProperty("--d", text[i]));
  }

  show(value: number, caption: string) {
    this.write(`$${value.toLocaleString("en-US")}`);
    this.cap.textContent = caption;
    this.el.style.opacity = "1";
  }
  hide() {
    this.el.style.opacity = "0";
  }
  /** comes up from zero, once it has been given time to be a zero */
  roll(value: number, caption: string, wait: number) {
    this.write(`$${value.toLocaleString("en-US").replace(/\d/g, "0")}`);
    this.later(() => this.show(value, caption), wait);
  }
}
