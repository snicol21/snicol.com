"use client";

import { useEffect, useState } from "react";

export type CliTocLink = {
  readonly id: string;
  readonly label: string;
};

export function CliToc({
  linkClassName,
  links,
  listClassName,
  navClassName,
}: {
  readonly linkClassName: string;
  readonly links: readonly CliTocLink[];
  readonly listClassName: string;
  readonly navClassName: string;
}) {
  const [current, setCurrent] = useState<string | undefined>(undefined);
  const ids = links.map((link) => link.id).join(" ");

  useEffect(() => {
    if (typeof IntersectionObserver !== "function") return;
    const headings = ids
      .split(" ")
      .map((id) => document.getElementById(id))
      .filter((node) => node instanceof HTMLElement);
    if (headings.length === 0) return;
    const visible = new Map<string, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.set(entry.target.id, entry.boundingClientRect.top);
          else visible.delete(entry.target.id);
        }
        const next = [...visible.entries()].sort((left, right) => left[1] - right[1])[0]?.[0];
        setCurrent(next);
      },
      { rootMargin: "-30% 0px -55% 0px", threshold: [0, 1] },
    );
    for (const heading of headings) observer.observe(heading);
    return () => observer.disconnect();
  }, [ids]);

  return (
    <nav aria-label="On this page" className={navClassName}>
      <ol className={listClassName}>
        {links.map((link) => (
          <li key={link.id}>
            <a
              aria-current={link.id === current ? "true" : undefined}
              className={linkClassName}
              href={`#${link.id}`}
            >
              {link.label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
