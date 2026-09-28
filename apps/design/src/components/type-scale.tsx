import { snicolTheme } from "@snicol/ui";

const SAMPLE = "Ideas made clear, useful, and quietly memorable.";

export function TypeScale() {
  return (
    <div className="type-scale">
      {Object.entries(snicolTheme.typography.sizes).map(([token, size]) => (
        <div className="type-scale-row" key={token}>
          <span className="type-scale-token">
            {token}
            <br />
            {size}
          </span>
          <span style={{ fontSize: size, lineHeight: snicolTheme.typography.lineHeights.tight }}>{SAMPLE}</span>
        </div>
      ))}
    </div>
  );
}
