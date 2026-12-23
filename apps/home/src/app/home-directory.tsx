"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { useDiscoveredSignedIn } from "@snicol/ui/components/site-session";
import { DirectoryArt } from "@snicol/ui/components/page-marks";
import { useBoop } from "@snicol/ui/use-boop";
import {
  pageListing,
  visibleSiteMenuGroups,
  type PageHeaderPath,
  type SiteMenuItem,
} from "@snicol/ui/site-routes";

type DirectoryPath = Exclude<PageHeaderPath, "/">;

type DirectoryLinkItem = Exclude<SiteMenuItem, { readonly kind: "sign-out" }>;

type DirectoryEntry = {
  readonly item: DirectoryLinkItem;
};

const directoryPaths = [
  "/blog",
  "/til",
  "/notes",
  "/journal",
  "/design",
  "/portfolio",
  "/cli",
  "/about",
  "/now",
  "/resume",
  "/login",
  "/admin",
  "/cms",
] as const satisfies readonly DirectoryPath[];

function isDirectoryPath(path: string): path is DirectoryPath {
  return (directoryPaths as readonly string[]).includes(path);
}

function isDirectoryLink(item: SiteMenuItem): item is DirectoryLinkItem {
  return item.kind !== "sign-out";
}

function DirectoryCard({ item }: DirectoryEntry) {
  const boop = useBoop();
  if (!isDirectoryPath(item.path)) throw new Error(`No directory mark for ${item.path}`);
  const listing = pageListing(item.path);
  const titleId = `home-directory-${item.id}-title`;
  const descriptionId = `home-directory-${item.id}-description`;
  const description = listing.description;

  return (
    <a
      aria-describedby={description === undefined ? undefined : descriptionId}
      aria-labelledby={titleId}
      className="directory-card snicol-lift snicol-press snicol-card-lift"
      href={item.path}
      onFocus={(event) => {
        if (event.currentTarget.matches(":focus-visible")) boop.trigger();
      }}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") boop.trigger();
      }}
    >
      <span className="directory-card-frame rounded-xl border border-border bg-card text-card-foreground shadow-sm">
        <span className="directory-card-copy">
          <div className="directory-card-title leading-none font-semibold" data-slot="card-title" id={titleId}>
            {listing.subtitle}
          </div>
          <p className="directory-card-kicker">{listing.label}</p>
          {description === undefined ? null : (
            <p className="directory-card-description" id={descriptionId}>
              {description}
            </p>
          )}
        </span>
        <span className="directory-card-art">
          <span className={`directory-card-mark ${boop.className}`} data-booped={boop.dataBooped} style={boop.style}>
            <DirectoryArt path={item.path} />
          </span>
        </span>
      </span>
    </a>
  );
}

function directoryEntries(signedIn: boolean): DirectoryEntry[] {
  return visibleSiteMenuGroups(signedIn).flatMap((group) =>
    group.items.flatMap((item) => {
      if (!isDirectoryLink(item) || !isDirectoryPath(item.path)) return [];
      return [{ item }];
    }),
  );
}

function cardVisible(link: Element): boolean {
  if (!(link instanceof HTMLElement)) return false;
  const rect = link.getBoundingClientRect();
  return rect.bottom > 0 && rect.top < window.innerHeight;
}

/**
 * Keep every card that is already on screen, drop Sign in, and append the
 * signed-in cards that are not on screen. Visible cards stay put.
 */
function stableSignedInEntries(list: HTMLUListElement): DirectoryEntry[] {
  const signedIn = directoryEntries(true);
  const byPath = new Map(signedIn.map((entry) => [entry.item.path, entry]));
  const visiblePaths: string[] = [];
  for (const link of list.querySelectorAll(":scope > li > a")) {
    const href = link.getAttribute("href");
    if (!href || href === "/login" || !byPath.has(href) || !cardVisible(link)) continue;
    visiblePaths.push(href);
  }
  const kept = visiblePaths.flatMap((path) => {
    const entry = byPath.get(path);
    return entry ? [entry] : [];
  });
  const used = new Set(visiblePaths);
  return [...kept, ...signedIn.filter((entry) => !used.has(entry.item.path))];
}

export function HomeDirectory({ signedIn }: { readonly signedIn?: boolean }) {
  const discovered = useDiscoveredSignedIn();
  const explicit = signedIn !== undefined;
  const active = explicit ? signedIn : discovered;
  const listRef = useRef<HTMLUListElement>(null);
  const [placed, setPlaced] = useState<DirectoryEntry[] | null>(null);
  const entries = explicit || !active ? directoryEntries(active) : (placed ?? directoryEntries(false));

  useLayoutEffect(() => {
    if (explicit || !active) return;
    const list = listRef.current;
    if (!list) return;
    // The signed-in cards depend on which public cards are already on screen.
    setPlaced(stableSignedInEntries(list));
  }, [active, explicit]);

  return (
    <ul className="directory" ref={listRef}>
      {entries.map((entry) => (
        <li key={entry.item.id}>
          <DirectoryCard item={entry.item} />
        </li>
      ))}
    </ul>
  );
}
