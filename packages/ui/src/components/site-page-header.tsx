import React, { Fragment, type ReactNode } from "react";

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

export type SitePageHeaderProps = HeaderFrame & {
  readonly breadcrumb?: BreadcrumbTrail;
  readonly label?: string;
  readonly title?: string;
};

function CrumbBody({ crumb, current }: { readonly crumb: BreadcrumbCrumb; readonly current: boolean }) {
  if (current) return <span aria-current="page">{crumb.label}</span>;
  if (crumb.href) return <a href={crumb.href}>{crumb.label}</a>;
  return <span>{crumb.label}</span>;
}

function Breadcrumb({ crumbs }: { readonly crumbs: BreadcrumbTrail }) {
  const collapseMiddle = crumbs.length > 2;
  const parent = crumbs.length >= 2 ? crumbs[crumbs.length - 2] : undefined;
  return (
    <nav aria-label="Breadcrumb">
      {parent?.href ? (
        <a className="snicol-page-header__mobile-back" href={parent.href}>
          ‹ {parent.label}
        </a>
      ) : null}
      <ol className="snicol-page-header__crumbs">
        {crumbs.map((crumb, index) => {
          const current = index === crumbs.length - 1;
          return (
            <Fragment key={`${crumb.label}-${index}`}>
              {collapseMiddle && index === 1 ? (
                <li aria-hidden="true" className="snicol-page-header__ellipsis">
                  <span>...</span>
                </li>
              ) : null}
              <li>
                <CrumbBody crumb={crumb} current={current} />
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}

export function TitleWithMark({ title, mark }: { readonly title: string; readonly mark: ReactNode }) {
  const words = title.trim().split(/\s+/);
  const last = words.pop() ?? title;
  const lead = words.join(" ");
  return (
    <>
      {lead.length > 0 ? <>{lead} </> : null}
      <span className="snicol-page-header__title-end">
        {last}
        {mark}
      </span>
    </>
  );
}

export function SitePageHeader(props: SitePageHeaderProps) {
  const scene = props.scene ?? "here";
  const className = ["snicol-page-header", props.className].filter(Boolean).join(" ");
  const leading = props.leading ? <span className="snicol-page-header__leading">{props.leading}</span> : null;
  return (
    <header
      className={className}
      data-first-line={props.breadcrumb ? "breadcrumb" : "label"}
      data-scene={scene}
      data-snicol-page-header=""
    >
      {props.breadcrumb ? (
        <div className="snicol-page-header__line snicol-page-header__trail">
          <Breadcrumb crumbs={props.breadcrumb} />
        </div>
      ) : null}
      {props.label ? (
        <div className="snicol-page-header__line snicol-page-header__label-row">
          <p className="section-label">{props.label}</p>
          {leading}
        </div>
      ) : null}
      {props.title ? (
        <div className="snicol-page-header__title-row">
          <div className="snicol-page-header__title-main">
            <h1 id={props.titleId}>
              {props.label || !leading ? props.title : <TitleWithMark title={props.title} mark={leading} />}
            </h1>
          </div>
          {props.actions ? <div className="snicol-page-header__actions">{props.actions}</div> : null}
        </div>
      ) : null}
      {props.subtitle ? <div className="snicol-page-header__subtitle">{props.subtitle}</div> : null}
    </header>
  );
}
