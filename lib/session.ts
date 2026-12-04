import { SignJWT, jwtVerify } from "jose";
import type { UserAccessProfile, UserRole } from "@/lib/access";

export const SESSION_COOKIE_NAME = "hub_session";

export interface SessionPayload {
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  allowedDashboards: string[];
  active: boolean;
}

async function getSecretKey(): Promise<Uint8Array> {
  const raw =
    process.env.SESSION_SECRET?.trim() ||
    "demo-hub-session-secret-v1";
  const encoded = new TextEncoder().encode(raw);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return new Uint8Array(digest);
}

export async function signSessionToken(
  profile: UserAccessProfile,
  maxAgeSeconds = 60 * 60 * 12,
): Promise<string> {
  const key = await getSecretKey();
  return new SignJWT({
    uid: profile.uid,
    email: profile.email,
    name: profile.name,
    role: profile.role,
    allowedDashboards: profile.allowedDashboards,
    active: profile.active,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${maxAgeSeconds}s`)
    .sign(key);
}

export async function verifySessionToken(
  token: string | undefined | null,
): Promise<SessionPayload | null> {
  if (!token || !token.trim()) return null;
  try {
    const key = await getSecretKey();
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    if (
      typeof payload.uid !== "string" ||
      typeof payload.email !== "string" ||
      (payload.role !== "admin" && payload.role !== "user")
    ) {
      return null;
    }
    return {
      uid: payload.uid,
      email: payload.email,
      name: typeof payload.name === "string" ? payload.name : payload.email,
      role: payload.role,
      allowedDashboards: Array.isArray(payload.allowedDashboards)
        ? payload.allowedDashboards.filter((x): x is string => typeof x === "string")
        : [],
      active: payload.active !== false,
    };
  } catch {
    return null;
  }
}

