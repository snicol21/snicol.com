import * as React from "react";
import { excerptPreview } from "../excerpt-preview";
import { formatPublishedDate } from "../format-published-date";
import { postTitleTransitionName } from "../post-title";
import { readingTimeLabel } from "../reading-time";

export type PostRowProps = {
  readonly slug: string;
  readonly title: string;
  readonly date: string | null;
  readonly excerpt: string;
  readonly readingMinutes?: number;
  readonly headingLevel: "h2" | "h3";
  readonly href?: string;
  readonly cue?: string;
};

function titleTag(level: PostRowProps["headingLevel"]): "h2" | "h3" {
  switch (level) {
    case "h2":
    case "h3":
      return level;
    default: {
      const unreachable: never = level;
      return unreachable;
    }
  }
}

function ArrowIcon() {
  return (
    <svg aria-hidden="true" className="post-row-arrow" focusable="false" viewBox="0 0 16 16">
      <path
        d="M2.5 8H11M7.5 4.5 12 8 7.5 11.5"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg aria-hidden="true" className="post-row-chevron" focusable="false" viewBox="0 0 16 16">
      <path
        d="M6 4.5 10.5 8 6 11.5"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
      />
    </svg>
  );
}

export function PostRow({
  slug,
  title,
  date,
  excerpt,
  readingMinutes,
  headingLevel,
  href = `/blog/${slug}`,
  cue = "Read post",
}: PostRowProps) {
  const Title = titleTag(headingLevel);
  const published = date === null ? null : formatPublishedDate(date);
  const showExcerpt = excerpt.trim().length > 0;
  const titleId = `post-row-title-${slug}`;
  const cueId = `post-row-cue-${slug}`;
  const excerptId = `post-row-excerpt-${slug}`;
  return (
    <a
      aria-describedby={showExcerpt ? excerptId : undefined}
      aria-labelledby={`${titleId} ${cueId}`}
      className="post-row"
      href={href}
    >
      <p className="post-row-meta">
        {published && date ? <time dateTime={date}>{published}</time> : null}
        {readingMinutes !== undefined ? (
          <>
            {published ? <span className="post-row-dot"> · </span> : null}
            <span className="post-row-reading">{readingTimeLabel(readingMinutes)}</span>
          </>
        ) : null}
      </p>
      <div className="post-row-body">
        <Title className="post-title" id={titleId} style={{ viewTransitionName: postTitleTransitionName(slug) }}>
          {title}
        </Title>
        {showExcerpt ? (
          <p className="post-row-excerpt" id={excerptId}>
            {excerptPreview(excerpt)}
          </p>
        ) : null}
        <p className="post-row-cue">
          <span id={cueId}>{cue}</span>
          <span aria-hidden="true" className="post-row-trail">
            <ArrowIcon />
            <ChevronIcon />
            <ChevronIcon />
          </span>
        </p>
      </div>
    </a>
  );
}
