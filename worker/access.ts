import { createRemoteJWKSet, jwtVerify } from "jose";
import type { JWTVerifyGetKey } from "jose";

export interface AccessConfiguration {
  ACCESS_TEAM_URL?: string;
  ACCESS_AUD?: string;
  UAN_EDITOR_EMAILS?: string;
}

export type Identity = { email: string; canEdit: boolean };

const keySets = new Map<string, JWTVerifyGetKey>();

function remoteKeys(issuer: string) {
  let keys = keySets.get(issuer);
  if (!keys) {
    keys = createRemoteJWKSet(new URL("/cdn-cgi/access/certs", issuer));
    keySets.set(issuer, keys);
  }
  return keys;
}

export function accessSettings(env: AccessConfiguration) {
  const audience = env.ACCESS_AUD?.trim();
  const issuer = env.ACCESS_TEAM_URL?.trim().replace(/\/$/, "");
  if (!audience || !issuer || !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/i.test(issuer)) return null;

  const editorEmails = new Set((env.UAN_EDITOR_EMAILS ?? "")
    .split(",").map(email => email.trim().toLowerCase()).filter(Boolean));
  return { audience, issuer, editorEmails };
}

export async function verifyAccess(
  token: string | null,
  settings: NonNullable<ReturnType<typeof accessSettings>>,
  keys: (issuer: string) => JWTVerifyGetKey = remoteKeys,
): Promise<Identity | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, keys(settings.issuer), {
      issuer: settings.issuer,
      audience: settings.audience,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "sub", "email"],
    });
    const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
    return email ? { email, canEdit: settings.editorEmails.has(email) } : null;
  } catch {
    return null;
  }
}
