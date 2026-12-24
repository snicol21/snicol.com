import React from "react";

export type PageTraversalLink = {
  readonly href: string;
  readonly title: string;
};

export type PageTraversalProps = {
  readonly ariaLabel: string;
  readonly previous?: PageTraversalLink;
  readonly indexHref: string;
  readonly indexLabel: string;
  readonly next?: PageTraversalLink;
};

export function PageTraversal({ ariaLabel, previous, indexHref, indexLabel, next }: PageTraversalProps) {
  return (
    <nav className="page-traversal" aria-label={ariaLabel}>
      {previous ? (
        <a className="page-traversal__previous" href={previous.href}>
          <span aria-hidden="true">←</span>
          <span className="page-traversal__title">{previous.title}</span>
        </a>
      ) : null}
      <a className="page-traversal__index" href={indexHref}>
        {indexLabel}
      </a>
      {next ? (
        <a className="page-traversal__next" href={next.href}>
          <span className="page-traversal__title">{next.title}</span>
          <span aria-hidden="true">→</span>
        </a>
      ) : null}
    </nav>
  );
}
