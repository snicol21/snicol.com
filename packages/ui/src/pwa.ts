"use client";

const clearCachesMessage = "snicol-clear-caches";

type InstallPrompt = Event & {
  readonly prompt: () => Promise<void>;
  readonly userChoice: Promise<{ readonly outcome: "accepted" | "dismissed" }>;
};

export type InstallOffer = "hidden" | "prompt" | "ios";

let promptEvent: InstallPrompt | undefined;
let installed = false;
const listeners = new Set<() => void>();

function publish() {
  for (const listener of listeners) listener();
}

function isInstallPrompt(event: Event): event is InstallPrompt {
  if (!("prompt" in event) || !("userChoice" in event)) return false;
  const prompt: unknown = Reflect.get(event, "prompt");
  const choice: unknown = Reflect.get(event, "userChoice");
  if (typeof prompt !== "function" || typeof choice !== "object" || choice === null) return false;
  return "then" in choice && typeof choice.then === "function";
}

function standalone(): boolean {
  const match = window.matchMedia?.("(display-mode: standalone)");
  if (match?.matches) return true;
  return Reflect.get(window.navigator, "standalone") === true;
}

function iosDevice(): boolean {
  const agent = window.navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(agent)) return true;
  return window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1;
}

export function installOffer(): InstallOffer {
  if (installed || standalone()) return "hidden";
  if (promptEvent) return "prompt";
  if (iosDevice()) return "ios";
  return "hidden";
}

export function subscribeInstallOffer(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export async function acceptInstallPrompt(): Promise<void> {
  const current = promptEvent;
  if (!current) return;
  promptEvent = undefined;
  publish();
  await current.prompt();
  const choice = await current.userChoice;
  if (choice.outcome === "accepted") installed = true;
  publish();
}

export function registerSiteServiceWorker(): void {
  if (!("serviceWorker" in navigator)) return;
  const host = window.location.hostname;
  if (host.endsWith(".snicol.com") && host !== "snicol.com") return;
  void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined);
}

export async function clearSiteCaches(): Promise<void> {
  const jobs: Promise<unknown>[] = [];
  if ("caches" in window) {
    const storage = window.caches;
    jobs.push(storage.keys().then((keys) => Promise.all(keys.map((key) => storage.delete(key)))));
  }
  const worker = navigator.serviceWorker?.controller;
  if (worker) {
    jobs.push(
      new Promise((resolve) => {
        const channel = new MessageChannel();
        const finish = () => {
          channel.port1.onmessage = null;
          channel.port1.close();
          resolve(undefined);
        };
        const timer = setTimeout(finish, 1500);
        if (typeof timer === "object" && timer !== null && "unref" in timer && typeof timer.unref === "function") {
          timer.unref();
        }
        channel.port1.onmessage = () => {
          clearTimeout(timer);
          finish();
        };
        worker.postMessage({ type: clearCachesMessage }, [channel.port2]);
      }),
    );
  }
  await Promise.all(jobs);
}

function isSignOutForm(target: EventTarget | null): target is HTMLFormElement {
  if (!(target instanceof HTMLFormElement)) return false;
  if (target.method.toLowerCase() !== "post") return false;
  const action = new URL(target.action, window.location.href);
  return action.origin === window.location.origin && action.pathname === "/logout";
}

export function bindSignOutCacheClear(doc: Document = document): () => void {
  const onSubmit = (event: Event) => {
    const form = event.target;
    if (!isSignOutForm(form)) return;
    if (form.dataset.snicolCachesCleared === "true") return;
    event.preventDefault();
    form.dataset.snicolCachesCleared = "true";
    void clearSiteCaches().finally(() => {
      if (typeof form.requestSubmit === "function") form.requestSubmit();
      else form.submit();
    });
  };
  doc.addEventListener("submit", onSubmit, true);
  return () => doc.removeEventListener("submit", onSubmit, true);
}

export function resetInstallOfferForTests(): void {
  promptEvent = undefined;
  installed = false;
  publish();
}

export function offerInstallPromptForTests(event: Event): void {
  if (!isInstallPrompt(event)) return;
  promptEvent = event;
  publish();
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    if (!isInstallPrompt(event)) return;
    event.preventDefault();
    promptEvent = event;
    publish();
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    promptEvent = undefined;
    publish();
  });
}
