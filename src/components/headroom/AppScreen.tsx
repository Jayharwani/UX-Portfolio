import type { CSSProperties } from "react";
import { Icon } from "./Icon";
import type { IconName } from "./icons";

/* --------------------------------------------------------------------------
   THE APP, AS HTML, AT ITS OWN SIZE: 390 x 844.

   Every screen the case study shows is here at once, and `data-s` on the
   outside says which one is up: 1 to 3 are Today when money is fine, low and
   short, 4 is where the number comes from, 5 is Add spend, 6 is Setup and 7 is
   Spending. The words, sizes and colours are the live app's. The shape is not
   here: it is in front of the glass.
   -------------------------------------------------------------------------- */

type Item = [icon: IconName, name: string];

const TABS: Item[] = [["home", "Today"], ["bar_chart", "Spending"], ["settings", "Settings"]];
function Tabs({ at }: { at: number }) {
  return (
    <div className="nav">
      {TABS.map(([icon, name], i) => (
        <div key={name} className={i === at ? "on" : ""}>
          <span className="pill">
            <Icon name={icon} fill={i === at} />
          </span>
          {name}
        </div>
      ))}
    </div>
  );
}

const Row = ({ icon, name, value }: { icon: IconName; name: string; value: string }) => (
  <div className="row">
    <Icon name={icon} />
    <span>{name}</span>
    <b>{value}</b>
  </div>
);

const KINDS: Item[] = [["restaurant", "Food"], ["local_cafe", "Coffee"], ["shopping_bag", "Shopping"], ["directions_bus", "Transport"]];
const BILLS: Item[] = [["home", "Rent"], ["wifi", "Wifi"], ["call", "Phone"], ["bolt", "Power"], ["shield", "Insurance"], ["directions_car", "Car"], ["play_circle", "Streaming"], ["receipt_long", "Other"]];
const WEEK: [day: string, spent: number][] = [["Thu", 18], ["Fri", 0], ["Sat", 42], ["Sun", 27], ["Mon", 12], ["Tue", 35], ["Wed", 0]];
const WAVE = `M2 7${Array.from({ length: 29 }, (_, i) => ` q5 ${i % 2 ? 8 : -8} 10 0`).join("")}`;

/** `still` is the picture of the first screen, with none of the others behind it */
export function AppScreen({ still }: { still?: boolean }) {
  return (
    <div className="app" data-s="1">
      <div className="lay home">
        <p className="title day">Wednesday</p>
        <div className="line">
          <span className="g1">Your bills are covered until payday.</span>
          {still ? null : <span className="g2">Go easy until payday.</span>}
          {still ? null : <span className="g3">Rent is due on Friday and there is not enough for it.</span>}
        </div>
        <div className="pb">
          <span className="add">
            <Icon name="add" />
            Add spend
          </span>
          {still ? null : <span className="see">See my bills</span>}
        </div>
        <p className="road title">Until payday</p>
      </div>
      <Tabs at={0} />
      {still ? null : <Rest />}
    </div>
  );
}

function Rest() {
  return (
    <>
      <div className="sheet s4">
        <i className="grab" />
        <p className="title what">Where $85 comes from</p>
        <div className="rows">
          <Row icon="account_balance_wallet" name="In your account" value="$2,500" />
          <Row icon="receipt_long" name="Kept for bills" value="$1,305" />
          <Row icon="calendar_month" name="Days until payday" value="14" />
        </div>
        <p className="how">What is left after bills is shared evenly across the days until payday.</p>
        <div className="wide">Got it</div>
        <p className="link">Change my balance</p>
      </div>

      <div className="sheet s5">
        <i className="grab" />
        <p className="sum">$0</p>
        <div className="chips">
          {KINDS.map(([icon, name]) => (
            <span key={name}>
              <Icon name={icon} />
              {name}
            </span>
          ))}
        </div>
        <div className="keys">
          {[..."123456789.0"].map((k) => (
            <i key={k} data-k={k}>
              {k}
            </i>
          ))}
          <i className="del">
            <Icon name="backspace" />
          </i>
        </div>
        <div className="wide">Add spend</div>
      </div>

      <div className="lay l6">
        <Icon name="arrow_back" />
        <svg className="wave" viewBox="0 0 294 14">
          <path d={WAVE} />
        </svg>
        <p className="title ask">Which bills do you pay?</p>
        <div className="tiles">
          {BILLS.map(([icon, name], i) => (
            <div key={name} className={i < 3 ? "on" : ""}>
              <Icon name={icon} fill={i < 3} />
              <span>{name}</span>
              {i < 3 ? <Icon name="check" /> : null}
            </div>
          ))}
        </div>
        <div className="wide">Done</div>
      </div>

      <div className="lay l7">
        <p className="title page">Spending</p>
        <div className="pick">
          <span>Week</span>
          <span>Month</span>
        </div>
        <p className="sum">$134</p>
        <p className="less">Less than last week</p>
        <div className="bars">
          {WEEK.map(([day, spent], i) => (
            <div key={day} className={day === "Tue" ? "on" : ""} style={{ "--h": spent ? (spent / 42) * 160 : 3, "--i": i } as CSSProperties}>
              <i />
              <span>{day}</span>
            </div>
          ))}
        </div>
        <p className="title then">
          <span>Yesterday</span>
          <span>$35</span>
        </p>
        <div className="rows">
          <Row icon="restaurant" name="Food" value="$24" />
          <Row icon="local_cafe" name="Coffee" value="$11" />
        </div>
        <div className="fab">
          <Icon name="add" />
          Add spend
        </div>
        <Tabs at={1} />
      </div>
    </>
  );
}
