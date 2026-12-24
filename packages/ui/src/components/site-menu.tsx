"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  menuItemArtPath,
  menuItemHref,
  menuLinkIsCurrent,
  visibleSiteMenuGroups,
  type SiteMenuItem,
  type SiteSection,
} from "../site-routes";
import { MenuArt } from "./page-marks";
import { InstallControl } from "./install-control";
import { WordmarkText } from "./wordmark";

type SiteMenuProps = {
  activeSection?: SiteSection;
  pathname?: string;
  signedIn?: boolean;
};

function isEventTarget(value: unknown): value is EventTarget {
  return (
    typeof value === "object" &&
    value !== null &&
    "addEventListener" in value &&
    typeof value.addEventListener === "function" &&
    "removeEventListener" in value &&
    typeof value.removeEventListener === "function"
  );
}

function routeNavigation(): EventTarget | null {
  if (!("navigation" in window)) return null;
  const value: unknown = Reflect.get(window, "navigation");
  return isEventTarget(value) ? value : null;
}

function isShownMenuControl(node: HTMLElement): boolean {
  const details = node.closest("details");
  if (!(details instanceof HTMLElement) || details.hasAttribute("open")) return true;
  return node.tagName === "SUMMARY";
}

function focusableMenuItems(menu: HTMLElement): HTMLElement[] {
  return [...menu.querySelectorAll("a, button, summary")].filter(
    (node): node is HTMLElement => node instanceof HTMLElement && isShownMenuControl(node),
  );
}

function MenuRow({
  item,
  current,
  onNavigate,
}: {
  item: SiteMenuItem;
  current: boolean;
  onNavigate: () => void;
}) {
  if (item.kind === "sign-out") {
    return (
      <li>
        <form action={item.action} method="post">
          <button className="snicol-bar" type="submit">
            {item.label}
          </button>
        </form>
      </li>
    );
  }

  return (
    <li>
      <a className="snicol-bar" href={menuItemHref(item)} aria-current={current ? "page" : undefined} onClick={onNavigate}>
        <MenuArt path={menuItemArtPath(item)} />
        {item.label}
      </a>
    </li>
  );
}

function MenuGroupView({
  headingId,
  label,
  children,
}: {
  headingId: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="site-shell-menu-group" role="group" aria-labelledby={headingId}>
      <p className="site-shell-menu-heading" id={headingId}>
        {label}
      </p>
      <ul>{children}</ul>
    </div>
  );
}

const homeMenuItem = { kind: "section", id: "home", label: "Home", path: "/" } as const;

export function SiteMenu({ activeSection, pathname, signedIn = false }: SiteMenuProps) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLElement>(null);
  const groups = visibleSiteMenuGroups(signedIn);
  const close = () => setOpen(false);
  const homeCurrent = menuLinkIsCurrent(homeMenuItem, { activeSection, pathname });

  useEffect(() => {
    if (!open) return;
    const menu = menuRef.current;
    if (menu) focusableMenuItems(menu)[0]?.focus();

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (menuRef.current?.contains(target)) return;
      if (buttonRef.current?.contains(target)) return;
      close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        buttonRef.current?.focus();
        return;
      }
      if (event.key !== "Tab") return;
      const currentMenu = menuRef.current;
      if (!currentMenu) return;
      const items = focusableMenuItems(currentMenu);
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (!firstItem || !lastItem) return;
      const active = document.activeElement;
      const inside = active instanceof Node && currentMenu.contains(active);
      if (!inside) {
        event.preventDefault();
        const next = event.shiftKey ? lastItem : firstItem;
        next.focus();
        return;
      }
      if (event.shiftKey && active === firstItem) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && active === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("popstate", close);
    const navigation = routeNavigation();
    navigation?.addEventListener("navigate", close);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("popstate", close);
      navigation?.removeEventListener("navigate", close);
    };
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="site-shell-icon-button site-shell-menu-button snicol-bar"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((value) => !value)}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          {open ? (
            <path
              d="M4 4l8 8M12 4l-8 8"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          ) : (
            <path
              d="M3 4.5h10M3 8h10M3 11.5h10"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          )}
        </svg>
      </button>
      <nav ref={menuRef} id={menuId} className="site-shell-menu" aria-label="Site menu" hidden={!open}>
        <p className="site-shell-menu-mark" aria-hidden="true">
          <WordmarkText />
        </p>
        <div className="site-shell-menu-home">
          <ul>
            <MenuRow item={homeMenuItem} current={homeCurrent} onNavigate={close} />
          </ul>
        </div>
        {groups.map((group) => {
          const rows = group.items.map((item) => (
            <MenuRow
              key={item.kind === "sign-out" ? "sign-out" : item.id}
              item={item}
              current={item.kind === "sign-out" ? false : menuLinkIsCurrent(item, { activeSection, pathname })}
              onNavigate={close}
            />
          ));
          if (signedIn && group.id === "account") {
            const headingId = `${menuId}-account`;
            return (
              <details className="site-shell-menu-account" key={group.id}>
                <summary id={headingId}>Account</summary>
                <div className="site-shell-menu-group" role="group" aria-labelledby={headingId}>
                  <ul>{rows}</ul>
                </div>
              </details>
            );
          }
          const headingId = `${menuId}-${group.id}`;
          return (
            <MenuGroupView key={group.id} headingId={headingId} label={group.label}>
              {rows}
            </MenuGroupView>
          );
        })}
        <InstallControl />
      </nav>
    </>
  );
}
