import Link from "next/link";

export default function ExampleProject() {
  return (
    <main className="portfolio-shell">
      <nav className="portfolio-nav" aria-label="Project navigation">
        <Link className="wordmark" href="/">
          Snicol / Work
        </Link>
        <Link className="text-link" href="/">
          All projects
        </Link>
      </nav>

      <article className="portfolio-header">
        <p className="eyebrow">Case study / 01</p>
        <h1>Field Notes</h1>
        <p className="lede">
          A calmer way to collect observations, references, and next steps.
          This small concept gives loose thoughts enough structure to become
          useful.
        </p>
      </article>
    </main>
  );
}
