import { MediaFrame } from "@snicol/ui/components/media-frame";
import { Button } from "@snicol/ui/components/ui/button";

const focusItems = [
  "Turning messy data into something useful",
  "Automating the busywork",
  "Software that helps patients own their health data",
] as const;

export default function Home() {
  return (
    <main className="home-content">
      <section className="hero" aria-labelledby="home-title">
        <div className="hero-copy">
          <p className="section-label">Spencer Nicol</p>
          <h1 id="home-title">
            Software engineer with an eye for design and a passion for automation.
          </h1>
          <p className="lede">
            I&apos;ve spent more than a decade building software in healthcare, from
            data architecture to full-stack web apps. I like finding simple answers
            to complex problems, and letting the computer do the work it should.
          </p>
          <aside className="font-hand home-aside">From Salt Lake City.</aside>
          <Button asChild size="lg">
            <a href="/portfolio">See my work</a>
          </Button>
        </div>
        <MediaFrame className="hero-media" />
      </section>

      <section className="focus" aria-labelledby="focus-title">
        <h2 id="focus-title">What I care about</h2>
        <ul>
          {focusItems.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <footer className="footer">
        <span>Salt Lake City, Utah</span>
        <a className="snicol-link underline" href="/about">About</a>
        <a className="snicol-link underline" href="/now">What I&apos;m building</a>
        <span>© 2026 Spencer Nicol</span>
      </footer>
    </main>
  );
}
