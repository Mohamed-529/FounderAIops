import dns from 'dns/promises';
import net from 'net';

export interface UrlSafetyResult {
  safe: boolean;
  reason?: string;
  resolvedIps?: string[];
}

export interface SafeFetchResult {
  ok: boolean;
  status?: number;
  finalUrl?: string;
  contentType?: string;
  text?: string;
  byteLength?: number;
  error?: string;
}

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
  'metadata.goog',
  'instance-data',
]);

function stripIpv6Brackets(hostname: string): string {
  return hostname.startsWith('[') && hostname.endsWith(']')
    ? hostname.slice(1, -1)
    : hostname;
}

export function isPrivateOrReservedIP(rawIp: string): boolean {
  const ip = stripIpv6Brackets(rawIp.trim()).toLowerCase();
  const family = net.isIP(ip);

  if (family === 4) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)) {
      return true;
    }
    const [a, b, c] = parts;

    // Unspecified / "this network" (0.0.0.0/8)
    if (a === 0) return true;
    // Loopback (127.0.0.0/8)
    if (a === 127) return true;
    // Private-use networks (RFC 1918)
    if (a === 10) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    // Link-local & cloud metadata (169.254.0.0/16)
    if (a === 169 && b === 254) return true;
    // Carrier-grade NAT (100.64.0.0/10)
    if (a === 100 && b >= 64 && b <= 127) return true;
    // IETF Protocol Assignments & Benchmarking (192.0.0.0/24, 198.18.0.0/15)
    if (a === 192 && b === 0 && c === 0) return true;
    if (a === 198 && (b === 18 || b === 19)) return true;
    // Documentation / Test (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24)
    if (a === 192 && b === 0 && c === 2) return true;
    if (a === 198 && b === 51 && c === 100) return true;
    if (a === 203 && b === 0 && c === 113) return true;
    // Multicast & Reserved (224.0.0.0/4, 240.0.0.0/4, 255.255.255.255)
    if (a >= 224) return true;
    return false;
  }

  if (family === 6) {
    // Strip zone index if present
    const clean = ip.split('%')[0]!;
    // Unspecified (::) and Loopback (::1)
    if (
      clean === '::' ||
      clean === '::1' ||
      /^0(:0){6}:0?0?0?[01]$/.test(clean)
    ) {
      return true;
    }

    // IPv4-mapped IPv6 in dotted form (e.g. ::ffff:127.0.0.1)
    const dottedMapped = clean.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
    if (dottedMapped?.[1]) {
      return isPrivateOrReservedIP(dottedMapped[1]);
    }

    // IPv4-mapped IPv6 in hex form (e.g. ::ffff:7f00:1 or ::ffff:a9fe:a9fe)
    const hexMapped = clean.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
    if (hexMapped?.[1] && hexMapped?.[2]) {
      const hi = parseInt(hexMapped[1], 16);
      const lo = parseInt(hexMapped[2], 16);
      const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
      return isPrivateOrReservedIP(ipv4);
    }

    // Unique local address (fc00::/7 -> fc.. or fd..)
    if (clean.startsWith('fc') || clean.startsWith('fd')) return true;
    // Link-local unicast (fe80::/10 -> fe80..febf)
    if (/^fe[89ab][0-9a-f]/i.test(clean)) return true;
    // Multicast (ff00::/8)
    if (clean.startsWith('ff')) return true;
    // Documentation (2001:db8::/32)
    if (clean.startsWith('2001:db8:') || clean.startsWith('2001:0db8:')) return true;
    return false;
  }

  // Unrecognized IP format: fail closed
  return true;
}

export async function isSafeUrl(targetUrl: string): Promise<UrlSafetyResult> {
  try {
    const parsed = new URL(targetUrl);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return { safe: false, reason: 'Only HTTP and HTTPS protocols are permitted.' };
    }

    if (parsed.username || parsed.password) {
      return { safe: false, reason: 'Embedded URL credentials are not permitted.' };
    }

    const hostname = stripIpv6Brackets(parsed.hostname.toLowerCase());
    if (!hostname) {
      return { safe: false, reason: 'Hostname is required.' };
    }

    if (
      BLOCKED_HOSTNAMES.has(hostname) ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal') ||
      hostname.endsWith('.localhost')
    ) {
      return { safe: false, reason: `Blocked internal hostname (${hostname}).` };
    }

    // Direct IP literal check (handles IPv4 and bracket-stripped IPv6)
    if (net.isIP(hostname)) {
      if (isPrivateOrReservedIP(hostname)) {
        return { safe: false, reason: 'Target IP is within private or reserved address space.' };
      }
      return { safe: true, resolvedIps: [hostname] };
    }

    // Resolve via both OS lookup (/etc/hosts aware) and DNS records
    const [lookupRes, ipv4Res, ipv6Res] = await Promise.all([
      dns.lookup(hostname, { all: true }).catch(() => [] as Array<{ address: string }>),
      dns.resolve4(hostname).catch(() => [] as string[]),
      dns.resolve6(hostname).catch(() => [] as string[]),
    ]);

    const allAddresses = Array.from(
      new Set([...lookupRes.map((r) => r.address), ...ipv4Res, ...ipv6Res])
    );

    if (allAddresses.length === 0) {
      return { safe: false, reason: 'Could not resolve hostname or domain has no IP records.' };
    }

    for (const ip of allAddresses) {
      if (isPrivateOrReservedIP(ip)) {
        return {
          safe: false,
          reason: `Resolved IP (${ip}) points to a private or reserved network.`,
        };
      }
    }

    return { safe: true, resolvedIps: allAddresses };
  } catch (err) {
    return { safe: false, reason: err instanceof Error ? err.message : 'Invalid URL format.' };
  }
}

export function stripHtmlToText(raw: string): string {
  return raw
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export async function safeFetchText(
  targetUrl: string,
  options?: {
    maxBytes?: number;
    timeoutMs?: number;
    maxRedirects?: number;
    allowLoopbackForTest?: boolean;
  }
): Promise<SafeFetchResult> {
  const maxBytes = options?.maxBytes ?? 256 * 1024;
  const timeoutMs = options?.timeoutMs ?? 5000;
  const maxRedirects = options?.maxRedirects ?? 3;

  let currentUrl = targetUrl;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    if (!options?.allowLoopbackForTest) {
      const check = await isSafeUrl(currentUrl);
      if (!check.safe) {
        return { ok: false, error: `SSRF Prevention: ${check.reason}` };
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          Accept: 'text/plain, text/html, application/json;q=0.9',
          'User-Agent': 'FounderOps-Evidence-Verifier/1.0',
        },
      });

      clearTimeout(timer);

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) {
          return { ok: false, status: response.status, error: 'Redirect missing Location header.' };
        }
        if (hop === maxRedirects) {
          return { ok: false, status: response.status, error: 'Exceeded maximum redirect hops.' };
        }
        currentUrl = new URL(location, currentUrl).toString();
        continue;
      }

      if (!response.ok) {
        return { ok: false, status: response.status, error: `Upstream returned HTTP ${response.status}.` };
      }

      const contentType = (response.headers.get('content-type') || 'text/plain').toLowerCase();
      if (
        !contentType.includes('text/') &&
        !contentType.includes('application/json') &&
        !contentType.includes('application/xml')
      ) {
        return { ok: false, status: response.status, error: `Unsupported content type: ${contentType}` };
      }

      const reader = response.body?.getReader();
      if (!reader) {
        const text = await response.text();
        if (Buffer.byteLength(text, 'utf-8') > maxBytes) {
          return { ok: false, status: response.status, error: `Source exceeds max byte limit (${maxBytes} bytes).` };
        }
        const normalized = contentType.includes('text/html') ? stripHtmlToText(text) : text;
        return {
          ok: true,
          status: response.status,
          finalUrl: currentUrl,
          contentType,
          text: normalized,
          byteLength: Buffer.byteLength(text, 'utf-8'),
        };
      }

      const chunks: Uint8Array[] = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          total += value.byteLength;
          if (total > maxBytes) {
            await reader.cancel();
            return { ok: false, status: response.status, error: `Source exceeds max byte limit (${maxBytes} bytes).` };
          }
          chunks.push(value);
        }
      }

      const rawText = Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf-8');
      const normalized = contentType.includes('text/html') ? stripHtmlToText(rawText) : rawText;

      return {
        ok: true,
        status: response.status,
        finalUrl: currentUrl,
        contentType,
        text: normalized,
        byteLength: total,
      };
    } catch (err) {
      clearTimeout(timer);
      const message =
        err instanceof Error && err.name === 'AbortError'
          ? `Source fetch timed out after ${timeoutMs}ms.`
          : err instanceof Error
            ? err.message
            : 'Network error fetching source.';
      return { ok: false, error: message };
    }
  }

  return { ok: false, error: 'Failed to retrieve source.' };
}
