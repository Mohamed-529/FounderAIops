import crypto from 'crypto';

export interface AuthPrincipal {
  userId: string;
  email: string;
  founderName: string;
  workspaceId: string;
  role: 'founder' | 'reviewer';
  demoMode: boolean;
  sid?: string;
  exp: number;
}

// Ephemeral fallback CSPRNG secret per process when SESSION_SECRET is unset in dev/test
const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  return EPHEMERAL_FALLBACK_SECRET;
}

const DEFAULT_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

// Known workspace founder directory for server-side identity & workspace binding
export const WORKSPACE_USERS: Array<{
  userId: string;
  email: string;
  founderName: string;
  workspaceId: string;
  role: 'founder' | 'reviewer';
}> = [
  {
    userId: 'usr-aarav-01',
    email: 'aarav@dentalops.in',
    founderName: 'Aarav Mehta',
    workspaceId: 'ws-dental-demo-01',
    role: 'founder',
  },
  {
    userId: 'usr-priya-02',
    email: 'priya@medtech.in',
    founderName: 'Priya Krishnan',
    workspaceId: 'ws-medtech-isolated-02',
    role: 'founder',
  },
];

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf-8');
}

function signPayload(encodedPayload: string): string {
  return base64UrlEncode(
    crypto.createHmac('sha256', getSigningSecret()).update(encodedPayload).digest()
  );
}

export function hashPasscode(passcode: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, actualSalt, 32).toString('hex');
  return { salt: actualSalt, hash: derived };
}

export function verifyPasscodeAgainstEnv(inputPasscode: string, envPasscode: string): boolean {
  const salt = 'founderops-env-passcode-v1';
  const expected = crypto.scryptSync(envPasscode, salt, 32);
  const actual = crypto.scryptSync(inputPasscode, salt, 32);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function verifyPasscodeHash(inputPasscode: string, salt: string, expectedHashHex: string): boolean {
  const actual = crypto.scryptSync(inputPasscode, salt, 32);
  const expected = Buffer.from(expectedHashHex, 'hex');
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function isProductionPasscodeConfigured(): boolean {
  const val = process.env.FOUNDEROPS_ADMIN_PASSCODE;
  return Boolean(val && val.trim().length > 0);
}

export function issueSessionToken(
  principal: Omit<AuthPrincipal, 'exp'>,
  ttlMs = DEFAULT_TTL_MS
): string {
  const full: AuthPrincipal = {
    ...principal,
    sid: crypto.randomUUID(),
    exp: Date.now() + ttlMs,
  };
  const encoded = base64UrlEncode(JSON.stringify(full));
  const sig = signPayload(encoded);
  return `${encoded}.${sig}`;
}

export function verifySessionToken(
  token: string,
  nowMs = Date.now()
): { valid: true; principal: AuthPrincipal } | { valid: false; reason: string } {
  if (!token || typeof token !== 'string') {
    return { valid: false, reason: 'Missing bearer token.' };
  }
  const parts = token.trim().split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { valid: false, reason: 'Malformed bearer token.' };
  }

  const [encodedPayload, providedSig] = parts;
  const expectedSig = signPayload(encodedPayload);

  const a = Buffer.from(providedSig, 'utf-8');
  const b = Buffer.from(expectedSig, 'utf-8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, reason: 'Invalid token signature.' };
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(encodedPayload)) as AuthPrincipal;
    if (!parsed || !parsed.userId || !parsed.workspaceId || typeof parsed.exp !== 'number') {
      return { valid: false, reason: 'Incomplete token claims.' };
    }
    if (nowMs >= parsed.exp) {
      return { valid: false, reason: 'Session token has expired.' };
    }
    return { valid: true, principal: parsed };
  } catch {
    return { valid: false, reason: 'Corrupted token payload.' };
  }
}

export function extractBearerFromRequest(
  authHeader: string | undefined,
  queryToken?: string
): string | null {
  if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
    const t = authHeader.slice(7).trim();
    if (t) return t;
  }
  if (typeof queryToken === 'string' && queryToken.trim()) {
    return queryToken.trim();
  }
  return null;
}
