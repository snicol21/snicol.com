import Link from "next/link";

const focusItems = [
  "Thoughtful interfaces",
  "Small, useful tools",
  "Work that stays human",
] as const;

export default function Home() {
  return (
    <main className="shell">
      <nav className="nav" aria-label="Primary navigation">
        <Link className="wordmark" href="/">
          Snicol
        </Link>
        <a className="text-link" href="/portfolio">
          View portfolio
        </a>
      </nav>

      <section className="hero" aria-labelledby="home-title">
        <p className="eyebrow">Independent maker</p>
        <h1 id="home-title">Ideas made clear, useful, and quietly memorable.</h1>
        <p className="lede">
          Snicol is a small digital home for experiments, selected work, and the
          details that make products feel considered.
        </p>
        <a className="button" href="/portfolio">
          Explore the work
        </a>
      </section>

      <section className="focus" aria-labelledby="focus-title">
        <h2 id="focus-title">A few things I care about</h2>
        <ul>
          {focusItems.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <footer className="footer">
        <span>Based in the small moments.</span>
        <span>© 2026 Snicol</span>
      </footer>
    </main>
  );
}
