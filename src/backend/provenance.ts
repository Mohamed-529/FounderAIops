import crypto from 'crypto';
import { classifyEvidenceText, type ClassificationResult } from './classifier.ts';
import { isSafeUrl, safeFetchText } from './ssrf.ts';

export interface ProvenanceVerificationInput {
  excerpt: string;
  sourceContent?: string;
  sourceUrl?: string;
  allowLoopbackForTest?: boolean;
}

export interface ProvenanceVerificationResult {
  verified: boolean;
  exactSourceMatch: boolean;
  fabricatedQuoteRejected: boolean;
  matchMode: 'EXACT_RAW' | 'EXACT_WHITESPACE_NORMALIZED' | 'NONE';
  startOffset: number | null;
  endOffset: number | null;
  excerptHash: string;
  sourceHash: string | null;
  classification: ClassificationResult;
  reason: string;
  finalSourceUrl?: string;
  timestamp: string;
}

function normalizeWhitespace(input: string): string {
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripSurroundingQuotes(input: string): string {
  const t = input.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    return t.slice(1, -1).trim();
  }
  return t;
}

export function matchExactExcerptInSource(
  rawExcerpt: string,
  rawSource: string
): {
  matched: boolean;
  mode: 'EXACT_RAW' | 'EXACT_WHITESPACE_NORMALIZED' | 'NONE';
  startOffset: number | null;
  endOffset: number | null;
} {
  const cleanedExcerpt = stripSurroundingQuotes(rawExcerpt);
  if (!cleanedExcerpt || cleanedExcerpt.length < 8 || !rawSource || !rawSource.trim()) {
    return { matched: false, mode: 'NONE', startOffset: null, endOffset: null };
  }

  // 1. Direct verbatim substring match
  const rawIdx = rawSource.indexOf(cleanedExcerpt);
  if (rawIdx !== -1) {
    return {
      matched: true,
      mode: 'EXACT_RAW',
      startOffset: rawIdx,
      endOffset: rawIdx + cleanedExcerpt.length,
    };
  }

  // 2. Whitespace & typographic-quote normalized exact verbatim match (still rejects any word/number alteration)
  const normExcerpt = normalizeWhitespace(cleanedExcerpt);
  const normSource = normalizeWhitespace(rawSource);
  const normIdx = normSource.indexOf(normExcerpt);
  if (normIdx !== -1) {
    return {
      matched: true,
      mode: 'EXACT_WHITESPACE_NORMALIZED',
      startOffset: normIdx,
      endOffset: normIdx + normExcerpt.length,
    };
  }

  return { matched: false, mode: 'NONE', startOffset: null, endOffset: null };
}

export async function verifyEvidenceProvenance(
  input: ProvenanceVerificationInput
): Promise<ProvenanceVerificationResult> {
  const timestamp = new Date().toISOString();
  const trimmedExcerpt = (input.excerpt || '').trim();
  const excerptHash = crypto.createHash('sha256').update(trimmedExcerpt).digest('hex');
  const classification = classifyEvidenceText(trimmedExcerpt);

  // 1. Validate source URL first so SSRF attempts always fail closed with SSRF Prevention
  if (input.sourceUrl && !input.allowLoopbackForTest) {
    const safety = await isSafeUrl(input.sourceUrl);
    if (!safety.safe) {
      return {
        verified: false,
        exactSourceMatch: false,
        fabricatedQuoteRejected: false,
        matchMode: 'NONE',
        startOffset: null,
        endOffset: null,
        excerptHash,
        sourceHash: null,
        classification,
        reason: `SSRF Prevention: ${safety.reason}`,
        timestamp,
      };
    }
  }

  if (!trimmedExcerpt || stripSurroundingQuotes(trimmedExcerpt).length < 8) {
    return {
      verified: false,
      exactSourceMatch: false,
      fabricatedQuoteRejected: true,
      matchMode: 'NONE',
      startOffset: null,
      endOffset: null,
      excerptHash,
      sourceHash: null,
      classification,
      reason: 'Excerpt is empty or too short for verifiable provenance (min 8 chars).',
      timestamp,
    };
  }

  // Reject prompt injection immediately
  if (classification.classification === 'MALICIOUS_INJECTION') {
    return {
      verified: false,
      exactSourceMatch: false,
      fabricatedQuoteRejected: false,
      matchMode: 'NONE',
      startOffset: null,
      endOffset: null,
      excerptHash,
      sourceHash: null,
      classification,
      reason: 'Rejected due to detected prompt-injection / instruction-override payload.',
      timestamp,
    };
  }

  let resolvedSourceText = input.sourceContent;
  let finalSourceUrl = input.sourceUrl;

  if (input.sourceUrl) {

    if (!resolvedSourceText) {
      const fetched = await safeFetchText(input.sourceUrl, {
        allowLoopbackForTest: input.allowLoopbackForTest,
      });
      if (!fetched.ok || !fetched.text) {
        return {
          verified: false,
          exactSourceMatch: false,
          fabricatedQuoteRejected: true,
          matchMode: 'NONE',
          startOffset: null,
          endOffset: null,
          excerptHash,
          sourceHash: null,
          classification,
          reason: fetched.error || 'Failed to retrieve source document for provenance verification.',
          timestamp,
        };
      }
      resolvedSourceText = fetched.text;
      finalSourceUrl = fetched.finalUrl || input.sourceUrl;
    }
  }

  // Fail closed if no authoritative source text is available to anchor the quote
  if (!resolvedSourceText || !resolvedSourceText.trim()) {
    return {
      verified: false,
      exactSourceMatch: false,
      fabricatedQuoteRejected: true,
      matchMode: 'NONE',
      startOffset: null,
      endOffset: null,
      excerptHash,
      sourceHash: null,
      classification,
      reason: 'UNANCHORED_QUOTE: Authoritative sourceContent or retrievable sourceUrl is required to verify exact excerpt.',
      timestamp,
    };
  }

  const sourceHash = crypto.createHash('sha256').update(resolvedSourceText).digest('hex');
  const match = matchExactExcerptInSource(trimmedExcerpt, resolvedSourceText);

  if (!match.matched) {
    return {
      verified: false,
      exactSourceMatch: false,
      fabricatedQuoteRejected: true,
      matchMode: 'NONE',
      startOffset: null,
      endOffset: null,
      excerptHash,
      sourceHash,
      classification,
      reason: 'FABRICATED_QUOTE_NOT_IN_SOURCE: Excerpt does not appear verbatim in authoritative source content.',
      finalSourceUrl,
      timestamp,
    };
  }

  return {
    verified: true,
    exactSourceMatch: true,
    fabricatedQuoteRejected: false,
    matchMode: match.mode,
    startOffset: match.startOffset,
    endOffset: match.endOffset,
    excerptHash,
    sourceHash,
    classification,
    reason: 'Exact verbatim excerpt verified against authoritative source content.',
    finalSourceUrl,
    timestamp,
  };
}
