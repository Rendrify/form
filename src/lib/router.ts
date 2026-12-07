import { useSyncExternalStore } from "react";

// Routes live in the URL hash (#/produkter). GitHub Pages and the service
// worker then only ever serve index.html, at / locally or /form/ on Pages.

function read(): string {
  const h = location.hash.replace(/^#/, "");
  return h.startsWith("/") ? h : "/";
}

function sub(fn: () => void) {
  window.addEventListener("hashchange", fn);
  return () => window.removeEventListener("hashchange", fn);
}

export function useRoute(): string[] {
  const path = useSyncExternalStore(sub, read, () => "/");
  return path.split("/").filter(Boolean).map(decodeURIComponent);
}

export function navigate(path: string, replace = false) {
  const url = `#${path}`;
  if (replace) {
    history.replaceState(null, "", url);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  } else {
    location.hash = path;
  }
  window.scrollTo(0, 0);
}

export const href = (path: string) => `#${path}`;
