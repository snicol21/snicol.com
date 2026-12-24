"use client";

import { useEffect, useId, useRef, useState } from "react";

const accountLinks = [
  { href: "/notes", label: "Notes" },
  { href: "/journal", label: "Journal" },
  { href: "/admin", label: "Admin" },
  { href: "/account/security", label: "Security" },
  { href: "/cms", label: "CMS" },
] as const;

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

function focusableAccountItems(menu: HTMLElement): HTMLElement[] {
  return [...menu.querySelectorAll("a, button")].filter(
    (node): node is HTMLElement => node instanceof HTMLElement,
  );
}

export function SiteAccountMenu({ signedIn = false }: { readonly signedIn?: boolean }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);

  useEffect(() => {
    if (!signedIn) setOpen(false);
  }, [signedIn]);

  useEffect(() => {
    if (!open) return;
    const menu = menuRef.current;
    if (menu) focusableAccountItems(menu)[0]?.focus();

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (menuRef.current?.contains(target)) return;
      if (buttonRef.current?.contains(target)) return;
      close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      close();
      buttonRef.current?.focus();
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

  if (!signedIn) return null;

  return (
    <div className="site-shell-account">
      <button
        ref={buttonRef}
        type="button"
        className="site-shell-icon-button site-shell-account-button snicol-bar"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label="Account menu"
        onClick={() => setOpen((value) => !value)}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="5.25" r="2.15" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path
            d="M3.4 13.1c.7-2.35 2.45-3.55 4.6-3.55s3.9 1.2 4.6 3.55"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="1.5"
          />
        </svg>
      </button>
      <div
        ref={menuRef}
        id={menuId}
        className="site-shell-account-menu"
        hidden={!open}
      >
        <ul>
          {accountLinks.map((item) => (
            <li key={item.href}>
              <a className="snicol-bar" href={item.href} onClick={close}>
                {item.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="site-shell-account-sign-out">
          <form action="/logout" method="post">
            <button className="snicol-bar" type="submit">
              Sign out
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
