import { snicolTheme } from "@snicol/ui";

const SWATCHES = [
  "background",
  "foreground",
  "primary",
  "secondary",
  "muted",
  "accent",
  "destructive",
  "ring",
  "statusPositive",
  "statusCaution",
  "statusNegative",
  "pageLight",
] as const;

function toCssVarName(key: string): string {
  return `--${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
}

export function TokenPalette() {
  return (
    <div className="swatch-grid">
      {SWATCHES.map((key) => (
        <div className="swatch" key={key}>
          <div className="swatch-fill" style={{ background: `var(${toCssVarName(key)})` }} />
          <div className="swatch-label">
            {toCssVarName(key)}
            <br />
            <span aria-hidden>
              {snicolTheme.colors.light[key]} / {snicolTheme.colors.dark[key]}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
