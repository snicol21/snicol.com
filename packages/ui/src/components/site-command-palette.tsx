"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  commandCatalog,
  commandItemDomId,
  filterCommandItems,
  type CommandItem,
} from "../command-items";
import type { CommandTil } from "../command-details";
import { loadPublishedCommandPosts, type CommandPost } from "../command-posts";
import { loadPublishedCommandTil } from "../command-til";
import { setThemePreference } from "../theme-preference";

type SiteCommandPaletteProps = {
  readonly signedIn: boolean;
};

export const commandNavigation = {
  assign(href: string): void {
    window.location.assign(href);
  },
};

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function isCommandShortcut(event: KeyboardEvent): boolean {
  if (event.defaultPrevented) return false;
  if (event.key !== "k" && event.key !== "K") return false;
  return event.metaKey || event.ctrlKey;
}

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function wrapIndex(index: number, length: number, delta: number): number {
  if (length === 0) return 0;
  return (index + delta + length) % length;
}

export function SiteCommandPalette({ signedIn }: SiteCommandPaletteProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [posts, setPosts] = useState<readonly CommandPost[]>([]);
  const [tils, setTils] = useState<readonly CommandTil[]>([]);
  const [reducedMotion, setReducedMotion] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const postsLoadedRef = useRef(false);
  const listId = useId();
  const labelId = useId();
  const items = useMemo(() => commandCatalog({ signedIn, posts, tils }), [signedIn, posts, tils]);
  const matches = useMemo(() => filterCommandItems(items, query), [items, query]);
  const activeItem = matches[activeIndex];

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActiveIndex(0);
    const restore = restoreRef.current;
    restoreRef.current = null;
    if (restore && restore.isConnected) restore.focus();
  }, []);

  const openPalette = useCallback(() => {
    const active = document.activeElement;
    restoreRef.current = active instanceof HTMLElement ? active : triggerRef.current;
    setReducedMotion(prefersReducedMotion());
    setQuery("");
    setActiveIndex(0);
    setOpen(true);
  }, []);

  const toggle = useCallback(() => {
    if (open) close();
    else openPalette();
  }, [close, open, openPalette]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isCommandShortcut(event)) return;
      const target = event.target;
      if (open && target instanceof Node && dialogRef.current?.contains(target)) {
        event.preventDefault();
        close();
        return;
      }
      if (isTypingTarget(target) && !(target instanceof Node && dialogRef.current?.contains(target))) {
        return;
      }
      event.preventDefault();
      toggle();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [close, open, toggle]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open || postsLoadedRef.current) return;
    postsLoadedRef.current = true;
    const controller = new AbortController();
    void Promise.all([
      loadPublishedCommandPosts(globalThis.fetch, controller.signal),
      loadPublishedCommandTil(globalThis.fetch, controller.signal),
    ]).then(([loadedPosts, loadedTil]) => {
      if (controller.signal.aborted) {
        postsLoadedRef.current = false;
        return;
      }
      setPosts(loadedPosts);
      setTils(loadedTil);
    });
    return () => controller.abort();
  }, [open]);

  useEffect(() => {
    if (activeIndex < matches.length) return;
    setActiveIndex(0);
  }, [activeIndex, matches.length]);

  useEffect(() => {
    if (!open || !activeItem) return;
    const node = document.getElementById(commandItemDomId(activeItem));
    node?.scrollIntoView({ block: "nearest" });
  }, [activeItem, open]);

  const runItem = (item: CommandItem) => {
    if (item.kind === "theme") {
      setThemePreference(item.preference);
      close();
      return;
    }
    close();
    commandNavigation.assign(item.href);
  };

  const onDialogKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => wrapIndex(index, matches.length, 1));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => wrapIndex(index, matches.length, -1));
      return;
    }
    if (event.key === "Enter" && activeItem) {
      event.preventDefault();
      runItem(activeItem);
      return;
    }
    if (event.key !== "Tab") return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const focusable = [...dialog.querySelectorAll<HTMLElement>("input, button, a, [tabindex]:not([tabindex='-1'])")].filter(
      (node) => !node.hasAttribute("disabled"),
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const onBackdrop = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) close();
  };

  const overlay =
    open && typeof document !== "undefined"
      ? createPortal(
          <div
            className="site-command-overlay"
            data-reduced-motion={reducedMotion ? "true" : "false"}
            onMouseDown={onBackdrop}
          >
            <div
              ref={dialogRef}
              className="site-command-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby={labelId}
              onKeyDown={onDialogKeyDown}
            >
              <h2 className="site-command-title" id={labelId}>
                Command palette
              </h2>
              <input
                ref={inputRef}
                className="site-command-input"
                type="text"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded="true"
                aria-controls={listId}
                aria-activedescendant={activeItem ? commandItemDomId(activeItem) : undefined}
                aria-label="Search commands"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                placeholder="Search pages, posts, and actions"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActiveIndex(0);
                }}
              />
              {matches.length === 0 ? (
                <p className="site-command-empty" role="status">
                  No matches
                </p>
              ) : (
                <ul className="site-command-list" id={listId} role="listbox" aria-label="Commands">
                  {matches.map((item, index) => {
                    const selected = index === activeIndex;
                    const previous = matches[index - 1];
                    const showGroup = previous?.group !== item.group;
                    return (
                      <li key={item.id} className="site-command-entry">
                        {showGroup ? (
                          <p className="site-command-group" aria-hidden="true">
                            {item.group}
                          </p>
                        ) : null}
                        <div
                          id={commandItemDomId(item)}
                          className="site-command-option"
                          role="option"
                          aria-selected={selected}
                          data-active={selected ? "true" : "false"}
                          onMouseEnter={() => setActiveIndex(index)}
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => runItem(item)}
                        >
                          <span className="site-command-option-label">{item.label}</span>
                          {item.kind === "link" ? (
                            <span className="site-command-option-hint">{item.href}</span>
                          ) : (
                            <span className="site-command-option-hint">Theme</span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="site-shell-icon-button site-shell-command-button snicol-bar"
        aria-label={open ? "Close command palette" : "Open command palette"}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => toggle()}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="7" cy="7" r="3.6" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M9.7 9.7 13.2 13.2" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
      {overlay}
    </>
  );
}
