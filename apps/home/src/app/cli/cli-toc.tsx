"use client";

import { useEffect, useState } from "react";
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
  const [current, setCurrent] = useState<string | undefined>(undefined);
  const ids = sections
    .flatMap((section) => (section.kind === "links" ? section.links : section.groups.flatMap((group) => group.links)))
    .map((link) => link.id)
    .join(" ");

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
        if (next) setCurrent(next);
      },
      { rootMargin: "-30% 0px -55% 0px", threshold: [0, 1] },
    );
    for (const heading of headings) observer.observe(heading);
    return () => observer.disconnect();
  }, [ids]);

  return (
    <nav aria-label="On this page" className={navClassName} data-cli-toc="">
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
