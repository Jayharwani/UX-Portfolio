import type { CSSProperties, ReactNode } from "react";
import { Icon } from "./Icon";

/* --------------------------------------------------------------------------
   THE HOME SCREEN BEFORE THIS ONE, redrawn from a photograph of it.

   Every `n` is one of its ten numbers. They are counted, nine of them fall off
   the phone, and the one that was the answer stays: $87, in small text.
   -------------------------------------------------------------------------- */

/** the same scatter every time, from 0 to 1 */
const any = (i: number) => (Math.sin(i * 91.7) * 43758.5) % 1;

function N({ i, keep, className = "", children }: { i: number; keep?: boolean; className?: string; children: ReactNode }) {
  return (
    <span className={`n ${keep ? "keep" : ""} ${className}`} style={{ "--fx": `${Math.round(any(i) * 220)}px`, "--fr": `${Math.round(any(i + 5) * 70)}deg` } as CSSProperties}>
      {children}
    </span>
  );
}

export function OldScreen() {
  return (
    <>
      <div className="bg">
        <div className="fade">
          <p className="a hi">Good afternoon</p>
          <div className="card c1" />
          <p className="a safe">SAFE TO SPEND</p>
          <p className="a track">On track</p>
          <p className="a soon">COMING UP</p>
          <div className="card c2" />
          <span className="a chip r1">
            <Icon name="home" />
          </span>
          <p className="a bill r1">Rent</p>
          <span className="a chip r2">
            <Icon name="wifi" />
          </span>
          <p className="a bill r2">Wifi</p>
          <p className="a more">+ Add</p>
          <div className="tabs">
            <b>Home</b>
            <span>Plan</span>
            <span>Menu</span>
          </div>
        </div>
      </div>
      <p className="a date">
        <b className="fade">Thursday, </b>
        <N i={0}>June 11</N>
      </p>
      <p className="a main">
        <N i={1}>$1,730</N>
      </p>
      <p className="a day">
        <N i={2} keep>
          $87
        </N>
        <span className="fade"> a day</span>
        <span className="gap" />
        <N i={3}>20</N>
        <span className="fade"> days to payday</span>
      </p>
      <p className="a account">
        <span className="fade">In your account </span>
        <N i={4} className="green">
          $2,500
        </N>
        <span className="gap" />
        <span className="fade">Next pay </span>
        <N i={5}>Jul 1</N>
      </p>
      <p className="a cost r1">
        <N i={6}>$650</N>
      </p>
      <p className="a due r1">
        <N i={7}>Jun 28</N>
      </p>
      <p className="a cost r2">
        <N i={8}>$120</N>
      </p>
      <p className="a due r2">
        <N i={9}>Jun 28</N>
      </p>
    </>
  );
}
