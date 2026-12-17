// Only fixed labels and numeric measurements can cross the verifier's IPC boundary.
export class VerificationFailure extends Error {}

export function failureLabel(error) {
  if (error instanceof VerificationFailure) return error.message;
  if (error?.name === 'TimeoutError') return 'client timeout (45000ms)';
  return 'unexpected workflow error';
}

export async function readApi(response, extraction = false) {
  const http = 'HTTP ' + response.status;
  let body;
  try { body = await response.json(); }
  catch (error) {
    throw new VerificationFailure(http + (error?.name === 'TimeoutError' ? ' client timeout (45000ms)' : ' invalid API JSON'));
  }
  if (response.ok) {
    if (extraction) verifyExtraction(body, http);
    return body;
  }
  const message = typeof body?.error === 'string' ? body.error : '';
  let reason = 'unclassified API error';
  if (message === 'Model output failed strict schema validation.') {
    reason = 'model schema validation failed, issues=' + (Array.isArray(body.issues) ? body.issues.length : 'unknown');
  } else if (message === 'Model returned malformed JSON.') reason = 'malformed model JSON';
  else if (message === 'Model returned an empty response.') reason = 'empty model output';
  else if (message === 'Gemini extraction timed out after 25000ms.') reason = 'Gemini extraction timeout (25000ms)';
  else if (message.startsWith('GEMINI_API_KEY is not configured')) reason = 'Gemini configuration missing';
  else if (response.status === 429) reason = 'application rate or quota limit';
  else if (response.status >= 500) {
    const category = [
      ['RESOURCE_EXHAUSTED', /RESOURCE_EXHAUSTED|quota|rate limit|\b429\b/i],
      ['AUTH', /API_KEY_INVALID|API key not valid|UNAUTHENTICATED|PERMISSION_DENIED|\b40[13]\b/i],
      ['TIMEOUT', /DEADLINE_EXCEEDED|timed out|timeout/i],
      ['UNAVAILABLE', /UNAVAILABLE|overloaded|\b503\b/i],
      ['INVALID_ARGUMENT', /INVALID_ARGUMENT|\b400\b/i],
      ['NOT_FOUND', /NOT_FOUND|\b404\b/i],
      ['NETWORK', /fetch failed|ECONNRESET|ENOTFOUND/i],
    ].find(([, pattern]) => pattern.test(message));
    reason = 'provider category=' + (category?.[0] ?? 'unknown');
  }
  throw new VerificationFailure(http + ' ' + reason);
}

function verifyExtraction(draft, http) {
  const model = draft?._telemetry?.model;
  const criteria = draft?.acceptanceCriteria;
  const fail = label => { throw new VerificationFailure(http + ' assertion failed: ' + label); };
  if (typeof model !== 'string' || !model.startsWith('gemini')) fail('Gemini model telemetry');
  if (!Array.isArray(draft.assumptions) || draft.assumptions.length !== 2) fail('expected two assumptions');
  if (!Array.isArray(criteria) || criteria.length !== 3) fail('expected three acceptance criteria');
  const threshold = criteria[0]?.requiredThreshold;
  if (threshold !== 1) fail('acceptanceCriteria[0].requiredThreshold expected 1, actual ' +
    (Number.isInteger(threshold) ? threshold : 'missing or invalid'));
}
