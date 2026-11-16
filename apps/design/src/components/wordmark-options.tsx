import { snicolTheme } from "@snicol/ui";
import { WordmarkText } from "@snicol/ui/components/wordmark";

const options = [
  { id: "copper", name: "Copper" },
  { id: "pine", name: "Pine" },
  { id: "olive", name: "Olive" },
] as const;

const schemes = ["light", "dark"] as const;

export function WordmarkOptions() {
  return (
    <section className="section" aria-labelledby="wordmark-options-title">
      <div className="section-heading">
        <h2 id="wordmark-options-title">Wordmark color options</h2>
        <p>The s in the bar wordmark. Copper is the color in use.</p>
      </div>
      <div className="wordmark-options">
        {options.map((option) => (
          <div className="wordmark-option" key={option.id}>
            {schemes.map((scheme) => (
              <div className="wordmark-panel" data-snicol-scheme={scheme} data-wordmark={option.id} key={scheme}>
                <p className="site-shell-wordmark" aria-hidden="true">
                  <WordmarkText />
                </p>
                <p className="wordmark-option-label">
                  {option.name} {snicolTheme.brandMarks[scheme][option.id]}
                </p>
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
