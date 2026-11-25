import React, { type ReactNode } from "react";

export type BreadcrumbCrumb = {
  readonly href?: string;
  readonly label: string;
};

export type BreadcrumbTrail = readonly [BreadcrumbCrumb, ...BreadcrumbCrumb[]];

type HeaderFrame = {
  readonly actions?: ReactNode;
  readonly className?: string;
  readonly leading?: ReactNode;
  /**
   * "here" reserves the scene gap on this header.
   * "parent" is for the post hero, which already reserves that gap.
   */
  readonly scene?: "here" | "parent";
  readonly subtitle?: ReactNode;
  readonly titleId?: string;
};

export type SitePageHeaderProps = HeaderFrame &
  (
    | {
        readonly breadcrumb?: never;
        readonly label: string;
        readonly title: string;
      }
    | {
        readonly breadcrumb: BreadcrumbTrail;
        readonly label?: never;
        readonly title?: string;
      }
  );

function Chevron() {
  return (
    <svg aria-hidden="true" className="snicol-page-header__chevron" viewBox="0 0 16 16">
      <path
        d="M10 3.5 5.5 8 10 12.5"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function Breadcrumb({ crumbs }: { readonly crumbs: BreadcrumbTrail }) {
  const parentIndex = crumbs.length - 2;
  return (
    <nav aria-label="Breadcrumb">
      <ol className="snicol-page-header__crumbs">
        {crumbs.map((crumb, index) => {
          const current = index === crumbs.length - 1;
          const parent = index === parentIndex;
          return (
            <li data-parent={parent ? "true" : undefined} key={`${crumb.label}-${index}`}>
              {parent ? <Chevron /> : null}
              {current || !crumb.href ? (
                <span aria-current="page">{crumb.label}</span>
              ) : (
                <a href={crumb.href}>{crumb.label}</a>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function SitePageHeader(props: SitePageHeaderProps) {
  const scene = props.scene ?? "here";
  const className = ["snicol-page-header", props.className].filter(Boolean).join(" ");
  return (
    <header
      className={className}
      data-first-line={props.breadcrumb ? "breadcrumb" : "label"}
      data-scene={scene}
      data-snicol-page-header=""
    >
      <div className="snicol-page-header__line">
        {props.breadcrumb ? <Breadcrumb crumbs={props.breadcrumb} /> : <p className="section-label">{props.label}</p>}
        {props.leading ? <div className="snicol-page-header__leading">{props.leading}</div> : null}
      </div>
      {props.title ? (
        <div className="snicol-page-header__title-row">
          <h1 id={props.titleId}>{props.title}</h1>
          {props.actions ? <div className="snicol-page-header__actions">{props.actions}</div> : null}
        </div>
      ) : null}
      {props.subtitle ? <div className="snicol-page-header__subtitle">{props.subtitle}</div> : null}
    </header>
  );
}
