"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CliTocLink, CliTocSection } from "./cli-reference";

function sameName(label: string, links: readonly CliTocLink[]): boolean {
  return links.length === 1 && links[0]?.short === label && links[0]?.full === label;
}

function TocLinks({
  current,
  linkClassName,
  links,
  listClassName,
  variant,
}: {
  readonly current: string | undefined;
  readonly linkClassName: string;
  readonly links: readonly CliTocLink[];
  readonly listClassName: string;
  readonly variant: "full" | "short";
}) {
  return (
    <ol className={listClassName} data-cli-toc-variant={variant}>
      {links.map((link) => (
        <li key={link.id}>
          <a
            aria-current={link.id === current ? "true" : undefined}
            aria-label={variant === "short" ? link.ariaLabel : undefined}
            className={linkClassName}
            href={`#${link.id}`}
          >
            {variant === "short" ? link.short : link.full}
          </a>
        </li>
      ))}
    </ol>
  );
}

function TocGroup({
  current,
  fullClassName,
  groupClassName,
  label,
  labelClassName,
  linkClassName,
  links,
  shortClassName,
}: {
  readonly current: string | undefined;
  readonly fullClassName: string;
  readonly groupClassName: string;
  readonly label: string;
  readonly labelClassName: string;
  readonly linkClassName: string;
  readonly links: readonly CliTocLink[];
  readonly shortClassName: string;
}) {
  return (
    <div className={groupClassName}>
      {sameName(label, links) ? null : <p className={labelClassName}>{label}</p>}
      <TocLinks current={current} linkClassName={linkClassName} links={links} listClassName={fullClassName} variant="full" />
      <TocLinks current={current} linkClassName={linkClassName} links={links} listClassName={shortClassName} variant="short" />
    </div>
  );
}

export function CliToc({
  branchClassName,
  fullClassName,
  groupClassName,
  labelClassName,
  linkClassName,
  navClassName,
  sections,
  shortClassName,
}: {
  readonly branchClassName: string;
  readonly fullClassName: string;
  readonly groupClassName: string;
  readonly labelClassName: string;
  readonly linkClassName: string;
  readonly navClassName: string;
  readonly sections: readonly CliTocSection[];
  readonly shortClassName: string;
}) {
  const navRef = useRef<HTMLElement>(null);
  const [current, setCurrent] = useState<string | undefined>(undefined);
  const ids = sections
    .flatMap((section) => (section.kind === "links" ? section.links : section.groups.flatMap((group) => group.links)))
    .map((link) => link.id)
    .join(" ");

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const apply = () => {
      const next = `${Math.ceil(nav.getBoundingClientRect().height)}px`;
      if (nav.style.getPropertyValue("--toc-block") !== next) nav.style.setProperty("--toc-block", next);
    };
    apply();
    if (typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(apply);
    observer.observe(nav);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const headings = ids
      .split(" ")
      .map((id) => document.getElementById(id))
      .filter((node) => node instanceof HTMLElement);
    if (headings.length === 0) return;
    const update = () => {
      const margin = Number.parseFloat(getComputedStyle(headings[0]).scrollMarginTop) || 0;
      let next: string | undefined;
      for (const heading of headings) {
        if (heading.getBoundingClientRect().top <= margin + 1) next = heading.id;
      }
      setCurrent(next);
    };
    update();
    window.addEventListener("hashchange", update);
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      window.removeEventListener("hashchange", update);
      window.removeEventListener("scroll", update);
    };
  }, [ids]);

  return (
    <nav aria-label="On this page" className={navClassName} data-cli-toc="" ref={navRef}>
      {sections.map((section) =>
        section.kind === "links" ? (
          <TocGroup
            current={current}
            fullClassName={fullClassName}
            groupClassName={groupClassName}
            key={section.label}
            label={section.label}
            labelClassName={labelClassName}
            linkClassName={linkClassName}
            links={section.links}
            shortClassName={shortClassName}
          />
        ) : (
          <div className={branchClassName} key={section.label}>
            <p className={labelClassName}>{section.label}</p>
            {section.groups.map((group) => (
              <TocGroup
                current={current}
                fullClassName={fullClassName}
                groupClassName={groupClassName}
                key={`${section.label}-${group.label}`}
                label={group.label}
                labelClassName={labelClassName}
                linkClassName={linkClassName}
                links={group.links}
                shortClassName={shortClassName}
              />
            ))}
          </div>
        ),
      )}
    </nav>
  );
}
