import { snicolTheme } from "@snicol/ui";

const SAMPLE = "Ideas made clear, useful, and quietly memorable.";

const faces = [
  { name: "display", utility: "font-display" },
  { name: "body", utility: "font-sans" },
  { name: "hand", utility: "font-hand" },
] as const;

export function TypeScale() {
  return (
    <div className="type-scale">
      {faces.map((face) => (
        <div className="type-scale-row" key={face.name}>
          <span className="type-scale-token">{face.name}</span>
          <span className={`type-scale-sample ${face.utility}`}>{SAMPLE}</span>
        </div>
      ))}
      <div className="type-scale-row">
        <span className="type-scale-token">
          section
          <br />
          label
        </span>
        <p className="section-label">Spencer Nicol</p>
      </div>
      {Object.entries(snicolTheme.typography.sizes).map(([token, size]) => (
        <div className="type-scale-row" key={token}>
          <span className="type-scale-token">
            {token}
            <br />
            {size}
          </span>
          <span
            className="type-scale-sample"
            style={{ fontSize: size, lineHeight: snicolTheme.typography.lineHeights.tight }}
          >
            {SAMPLE}
          </span>
        </div>
      ))}
    </div>
  );
}
