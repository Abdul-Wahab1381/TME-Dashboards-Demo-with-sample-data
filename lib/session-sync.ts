"use client";

/*
  Small helpers for the login → hub redirect (guards against redirect loops).
*/

const REDIRECT_KEY = "hub-redirect-at";
const REDIRECT_LOOP_WINDOW_MS = 10_000;

let redirecting = false;

function readRedirectMark(): boolean {
  try {
    const at = Number(sessionStorage.getItem(REDIRECT_KEY) || 0);
    return at > 0 && Date.now() - at < REDIRECT_LOOP_WINDOW_MS;
  } catch {
    return false;
  }
}

// Read once when this page loads, before this page can write its own mark.
let arrivedByRedirect = typeof window !== "undefined" && readRedirectMark();

/** True when we sent the browser to the hub moments ago and the server sent it back here. */
export function redirectLooped(): boolean {
  return arrivedByRedirect;
}

export function clearRedirectMark(): void {
  redirecting = false;
  arrivedByRedirect = false;
  try {
    sessionStorage.removeItem(REDIRECT_KEY);
  } catch {
    // ignore
  }
}

/** Full-page navigation so the browser always sends the freshly set cookie. Runs once. */
export function goToHub(): void {
  if (redirecting) return;
  redirecting = true;
  try {
    sessionStorage.setItem(REDIRECT_KEY, String(Date.now()));
  } catch {
    // ignore
  }
  window.location.replace("/");
}
