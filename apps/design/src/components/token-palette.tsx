import { snicolTheme, type SemanticColor } from "@snicol/ui";

function isSemanticColor(key: string): key is SemanticColor {
  return Object.prototype.hasOwnProperty.call(snicolTheme.colors.light, key);
}

const SWATCHES = Object.keys(snicolTheme.colors.light).filter(isSemanticColor);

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
