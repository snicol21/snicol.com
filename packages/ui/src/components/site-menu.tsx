"use client";

import { useEffect, useId, useRef, useState } from "react";
import { signInRoute, siteMenuRoutes, type SiteMenuEntry, type SiteSection } from "../site-routes";
import { WordmarkText } from "./wordmark";

type SiteMenuProps = {
  activeSection?: SiteSection;
  menuItems?: readonly SiteMenuEntry[];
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

function focusableMenuItems(menu: HTMLElement): HTMLElement[] {
  return [...menu.querySelectorAll("a, button")].filter(
    (node): node is HTMLElement => node instanceof HTMLElement,
  );
}

export function SiteMenu({ activeSection, menuItems = [], signedIn = false }: SiteMenuProps) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLElement>(null);
  const links = [
    ...siteMenuRoutes.map((route) => ({
      href: route.path,
      label: route.label,
      current: route.id === activeSection,
    })),
    ...menuItems.map((item) => ({
      href: item.href,
      label: item.label,
      current: false,
    })),
  ];

  useEffect(() => {
    if (!open) return;
    const menu = menuRef.current;
    if (menu) focusableMenuItems(menu)[0]?.focus();

    const close = () => setOpen(false);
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
      <nav
        ref={menuRef}
        id={menuId}
        className="site-shell-menu"
        aria-label="Site menu"
        hidden={!open}
      >
        <p className="site-shell-menu-mark" aria-hidden="true">
          <WordmarkText />
        </p>
        <ul>
          {links.map((link) => (
            <li key={`${link.href}-${link.label}`}>
              <a
                className="snicol-bar"
                href={link.href}
                aria-current={link.current ? "page" : undefined}
                onClick={() => setOpen(false)}
              >
                {link.label}
              </a>
            </li>
          ))}
          <li className="site-shell-menu-sign-in">
            {signedIn ? (
              <form action="/logout" method="post">
                <button className="snicol-bar" type="submit">Sign out</button>
              </form>
            ) : (
              <a className="snicol-bar" href={signInRoute.path} onClick={() => setOpen(false)}>
                {signInRoute.label}
              </a>
            )}
          </li>
        </ul>
      </nav>
    </>
  );
}
