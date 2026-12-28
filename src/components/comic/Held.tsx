/* --------------------------------------------------------------------------
   THINGS PINCH HOLDS.

   Each is drawn around 0,0, which is the point the claw closes on, so any of
   them can go in either claw of any pose without being nudged into place.
   -------------------------------------------------------------------------- */

export function Pencil() {
  return (
    <g transform="rotate(38)">
      <path className="ob ob-sun" d="M-11-92H11V56H-11Z" />
      <path className="ob ob-paper" d="M-11 56H11L0 88Z" />
      <path className="ob-ink" d="M-4 77H4L0 88Z" />
      <path className="ob ob-paper" d="M-11-106H11V-92H-11Z" />
      <path className="ob ob-red" d="M-11-106V-116Q-11-126 0-126T11-116V-106Z" />
      <path className="ob-thin" d="M0-90V54" />
    </g>
  );
}

export function Fork() {
  return (
    <g transform="rotate(10)">
      <path className="ob ob-paper" d="M-6-40H6V62Q0 70-6 62Z" />
      <path className="ob ob-paper" d="M-22-104V-66Q-22-42 0-40T22-66V-104H12V-70H5V-104H-5V-70H-12V-104Z" />
    </g>
  );
}

export function Lens() {
  return (
    <g transform="rotate(14)">
      <path className="ob ob-sun" d="M-8-30H8V64H-8Z" />
      <circle className="ob ob-glass" cx="0" cy="-76" r="46" />
      <path className="ob-glint" d="M-26-84Q-20-104 0-106" />
    </g>
  );
}

export function WaitSign() {
  return (
    <g transform="rotate(-4)">
      <path className="ob ob-paper" d="M-6-40H6V72H-6Z" />
      <path className="ob ob-red" d="M-28-152H28L62-118V-62L28-28H-28L-62-62V-118Z" />
      <text className="ob-word" x="0" y="-76" textAnchor="middle">
        WAIT
      </text>
    </g>
  );
}

export function Bottle() {
  return (
    <g transform="rotate(12)">
      <path className="ob ob-glass" d="M-12-126H12V-96Q34-84 34-58V24Q34 40 18 40H-18Q-34 40-34 24V-58Q-34-84-12-96Z" />
      <path className="ob ob-paper" d="M-17-48H17V20H-17Z" />
      <path className="ob-line ob-line-s" d="M-8-32H8M-8-18H8M-8-4H3" />
      <path className="ob ob-sun" d="M-10-146H10V-124H-10Z" />
      <path className="ob-glint" d="M-24-54V-18" />
    </g>
  );
}
