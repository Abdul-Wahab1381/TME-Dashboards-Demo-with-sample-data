"use client";

/** Same as `fetch`; the signed session cookie is sent automatically with every request. */
export async function authFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  return fetch(input, { ...init, credentials: "same-origin" });
}
