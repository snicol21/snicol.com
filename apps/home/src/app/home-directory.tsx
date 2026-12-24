"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { useDiscoveredSignedIn } from "@snicol/ui/components/site-session";
import { DirectoryArt } from "@snicol/ui/components/page-marks";
import { useBoop } from "@snicol/ui/use-boop";
import {
  directoryListing,
  menuItemArtPath,
  menuItemHref,
  visibleSiteMenuGroups,
  type SiteMenuItem,
  type SiteMenuLink,
} from "@snicol/ui/site-routes";

type DirectoryEntry = {
  readonly item: SiteMenuLink;
};

function isDirectoryLink(item: SiteMenuItem): item is SiteMenuLink {
  return item.kind !== "sign-out";
}

function DirectoryCard({ item }: DirectoryEntry) {
  const boop = useBoop();
  const listing = directoryListing(item);
  const href = menuItemHref(item);
  const titleId = `home-directory-${item.id}-title`;
  const descriptionId = `home-directory-${item.id}-description`;
  const description = listing.description;

  return (
    <a
      aria-describedby={description === undefined ? undefined : descriptionId}
      aria-labelledby={titleId}
      className="directory-card snicol-lift snicol-press snicol-card-lift"
      href={href}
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
            <DirectoryArt path={menuItemArtPath(item)} />
          </span>
        </span>
      </span>
    </a>
  );
}

function directoryEntries(signedIn: boolean): DirectoryEntry[] {
  return visibleSiteMenuGroups(signedIn).flatMap((group) =>
    group.items.flatMap((item) => {
      if (!isDirectoryLink(item)) return [];
      if (item.kind === "section" && item.id === "home") return [];
      if (item.kind === "page" && item.id === "security") return [];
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
  const byHref = new Map(signedIn.map((entry) => [menuItemHref(entry.item), entry]));
  const visibleHrefs: string[] = [];
  for (const link of list.querySelectorAll(":scope > li > a")) {
    const href = link.getAttribute("href");
    if (!href || href === "/login" || !byHref.has(href) || !cardVisible(link)) continue;
    visibleHrefs.push(href);
  }
  const kept = visibleHrefs.flatMap((href) => {
    const entry = byHref.get(href);
    return entry ? [entry] : [];
  });
  const used = new Set(visibleHrefs);
  return [...kept, ...signedIn.filter((entry) => !used.has(menuItemHref(entry.item)))];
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
