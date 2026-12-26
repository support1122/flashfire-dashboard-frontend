// Admin API for the Auto Apply extension's operator codes.

export interface AutofillCode {
  id: string;
  code: string;
  email: string;
  createdAt: string;
  createdBy: string;
  lastUsedAt: string | null;
  applications: number;
  applicationsToday: number;
  lastAppliedAt: string | null;
}

const PATH = '/api/autofill-operator-codes';

export async function autofillApi<T>(apiBase: string, token: string, path = '', init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${apiBase}${PATH}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed (HTTP ${res.status})`);
  return body as T;
}

/** Makes a code for one operator. Throws with the server's reason. */
export async function createAutofillCode(apiBase: string, token: string, email: string): Promise<AutofillCode> {
  const { code } = await autofillApi<{ code: AutofillCode }>(apiBase, token, '', { method: 'POST', body: JSON.stringify({ email }) });
  return code;
}
