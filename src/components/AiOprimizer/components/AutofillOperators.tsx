import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, Key, Trash2, Users } from 'lucide-react';
import { autofillApi as call, type AutofillCode } from '../utils/autofillCodes';

// Operator codes for the FlashFire Auto Apply extension and the log of who
// applied to what. An operator signs in to the extension with the client's
// dashboard email and password, then their own 6-digit code from here. Codes
// have no expiry; deleting one signs that operator out everywhere.

interface Application {
  id: string;
  operatorEmail: string;
  clientEmail: string;
  company: string;
  jobTitle: string;
  url: string;
  portal: string;
  source: 'autofill' | 'manual';
  appliedAt: string;
}

interface Props {
  apiBase: string;
  token: string;
  /** Changes when a code was made in the Generate Session Key dialog. */
  refreshKey: number;
}

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : 'never');
const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');

export default function AutofillOperators({ apiBase, token, refreshKey }: Props) {
  const [codes, setCodes] = useState<AutofillCode[] | null>(null);
  const [codesError, setCodesError] = useState('');
  const [deletingId, setDeletingId] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const [operator, setOperator] = useState('');
  const shownOperator = useRef(''); // the filter as it is now, for answers that come back late
  const [operators, setOperators] = useState<string[]>([]);
  const [applications, setApplications] = useState<Application[] | null>(null);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [applicationsError, setApplicationsError] = useState('');

  const loadCodes = useCallback(async () => {
    try {
      setCodes((await call<{ codes: AutofillCode[] }>(apiBase, token)).codes);
      setCodesError('');
    } catch (e) {
      console.error('Failed to load auto fill codes:', e);
      setCodesError(errorText(e));
    }
  }, [apiBase, token]);

  const fetchApplications = useCallback(
    (before?: string) => {
      const params = new URLSearchParams();
      if (operator) params.set('operator', operator);
      if (before) params.set('before', before);
      return call<{ applications: Application[]; operators: string[]; nextBefore: string | null }>(apiBase, token, `/applications?${params}`);
    },
    [apiBase, token, operator]
  );

  useEffect(() => {
    loadCodes();
  }, [loadCodes, refreshKey]);

  useEffect(() => {
    let stale = false; // a slower answer for the previous filter must not win
    fetchApplications()
      .then((r) => {
        if (stale) return;
        setApplications(r.applications);
        setOperators(r.operators);
        setNextBefore(r.nextBefore);
        setApplicationsError('');
      })
      .catch((e) => {
        if (stale) return;
        console.error('Failed to load auto fill applications:', e);
        setApplicationsError(errorText(e));
      });
    return () => {
      stale = true;
    };
  }, [fetchApplications]);

  const loadMore = async () => {
    if (!nextBefore) return;
    const forOperator = operator; // this render's filter; the person can change it while we wait
    setLoadingMore(true);
    try {
      const r = await fetchApplications(nextBefore);
      if (forOperator !== shownOperator.current) return;
      setApplications((prev) => [...(prev || []), ...r.applications]);
      setNextBefore(r.nextBefore);
      setApplicationsError('');
    } catch (e) {
      console.error('Failed to load more applications:', e);
      setApplicationsError(errorText(e));
    } finally {
      setLoadingMore(false);
    }
  };

  const copy = async (c: AutofillCode) => {
    try {
      await navigator.clipboard.writeText(c.code);
      setCopiedId(c.id);
      setTimeout(() => setCopiedId(''), 1500);
    } catch (e) {
      console.error('Copy failed:', e);
    }
  };

  const remove = async (c: AutofillCode) => {
    if (!confirm(`Delete the auto fill code for ${c.email}? They are signed out of the extension right away. Their past applications stay in the list.`)) return;
    setDeletingId(c.id);
    try {
      await call(apiBase, token, `/${c.id}`, { method: 'DELETE' });
    } catch (e) {
      console.error('Failed to delete auto fill code:', e);
      alert(errorText(e));
    } finally {
      await loadCodes();
      setDeletingId('');
    }
  };

  return (
    <div className="bg-white/70 backdrop-blur-sm rounded-3xl shadow-xl border border-white/20 p-6">
      <h4 className="text-lg font-semibold text-gray-900 mb-1 flex items-center space-x-2">
        <Key className="h-5 w-5 text-emerald-600" />
        <span>Auto Fill Extension codes (6-digit)</span>
        {codes && codes.length > 0 && (
          <span className="px-2 py-0.5 text-xs font-medium bg-emerald-100 text-emerald-700 rounded-full">{codes.length}</span>
        )}
      </h4>
      <p className="text-sm text-gray-500 mb-4">Each operator signs in to the extension with their own code. No expiry: a code works until you delete it.</p>

      {codesError && <p role="alert" className="text-sm text-red-600 mb-3">Could not load the codes: {codesError}</p>}
      {codes === null && !codesError && <p className="text-sm text-gray-500">Loading codes...</p>}
      {codes?.length === 0 && <p className="text-sm text-gray-500">No codes yet. Press Generate Session Key and pick Auto Fill Extension.</p>}
      {codes && codes.length > 0 && (
        <ul className="max-h-[360px] overflow-y-auto pr-2 space-y-3 custom-scrollbar">
          {codes.map((c) => (
            <li key={c.id} className="bg-emerald-50/70 rounded-2xl p-4 border border-emerald-100">
              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold text-gray-900 break-all">{c.email}</span>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <code className="bg-emerald-100 px-2 py-1 rounded font-mono text-lg">{c.code}</code>
                  <button
                    type="button"
                    onClick={() => copy(c)}
                    className="p-2 text-gray-500 hover:text-gray-800 hover:bg-emerald-100 rounded-lg transition-colors"
                    title="Copy code"
                    aria-label={`Copy the code for ${c.email}`}
                  >
                    {copiedId === c.id ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(c)}
                    disabled={deletingId === c.id}
                    className="p-2 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Delete code"
                    aria-label={`Delete the code for ${c.email}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="text-sm text-gray-700 mt-1">
                <strong>{c.applicationsToday}</strong> applied today, <strong>{c.applications}</strong> in total
              </div>
              <div className="text-xs text-gray-500 mt-1">
                Created: {when(c.createdAt)}. Last sign-in: {when(c.lastUsedAt)}. Last application: {when(c.lastAppliedAt)}.
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 mt-8 mb-4">
        <h4 className="text-lg font-semibold text-gray-900 flex items-center space-x-2">
          <Users className="h-5 w-5 text-blue-600" />
          <span>Who applied to what</span>
        </h4>
        <div className="text-sm text-gray-600 flex items-center gap-2">
          <label htmlFor="autofill-operator-filter">Operator</label>
          <select
            id="autofill-operator-filter"
            value={operator}
            onChange={(e) => {
              shownOperator.current = e.target.value;
              setOperator(e.target.value);
            }}
            className="px-3 py-2 border border-gray-200 rounded-xl bg-white text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="">Everyone</option>
            {operators.map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
        </div>
      </div>

      {applicationsError && <p role="alert" className="text-sm text-red-600 mb-3">Could not load the applications: {applicationsError}</p>}
      {applications === null && !applicationsError && <p className="text-sm text-gray-500">Loading applications...</p>}
      {applications?.length === 0 && <p className="text-sm text-gray-500">No applications logged with an operator code yet.</p>}
      {applications && applications.length > 0 && (
        <>
          <div className="max-h-[480px] overflow-auto custom-scrollbar">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-gray-500 sticky top-0 bg-white">
                <tr>
                  <th scope="col" className="py-2 pr-4 font-medium">Operator</th>
                  <th scope="col" className="py-2 pr-4 font-medium">Client</th>
                  <th scope="col" className="py-2 pr-4 font-medium">Job</th>
                  <th scope="col" className="py-2 pr-4 font-medium">Applied</th>
                </tr>
              </thead>
              <tbody>
                {applications.map((a) => (
                  <tr key={a.id} className="border-t border-gray-100 align-top">
                    <td className="py-2 pr-4 font-medium text-gray-900 break-all">{a.operatorEmail}</td>
                    <td className="py-2 pr-4 text-gray-700 break-all">{a.clientEmail}</td>
                    <td className="py-2 pr-4 text-gray-700">
                      <div className="text-gray-900">{a.jobTitle || 'Unknown role'}</div>
                      <div className="text-xs text-gray-500">
                        {a.company || 'Unknown company'}
                        {a.url && (
                          <a href={a.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 ml-2 text-blue-600 hover:underline">
                            Open <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="py-2 pr-4 text-gray-700 whitespace-nowrap">
                      {when(a.appliedAt)}
                      {a.source === 'manual' && <div className="text-xs text-gray-500">Logged by hand</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {nextBefore && (
            <button
              type="button"
              onClick={loadMore}
              disabled={loadingMore}
              className="mt-4 px-4 py-2 border border-gray-200 text-gray-700 rounded-xl hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              {loadingMore ? 'Loading...' : 'Load more'}
            </button>
          )}
        </>
      )}
    </div>
  );
}
