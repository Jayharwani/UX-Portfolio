import { iconPath, type IconName } from "./icons";

export function Icon({ name, fill }: { name: IconName; fill?: boolean }) {
  return (
    <svg className="i" viewBox="0 -960 960 960" aria-hidden="true" focusable="false">
      <path d={iconPath(name, fill)} />
    </svg>
  );
}
