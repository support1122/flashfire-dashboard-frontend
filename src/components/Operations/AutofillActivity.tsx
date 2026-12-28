import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { AlertCircle, ClipboardList, ExternalLink, GraduationCap, Loader2, Pencil, Plus, RefreshCw } from 'lucide-react';
import { TokenManager } from '../../utils/tokenManager.ts';
import LoadMore from './LoadMore.tsx';
import SourceChip from './SourceChip.tsx';
import { boardName, focusRing, formatMoment, inputClass, quietButton } from './autofillUi.ts';

// Operations > Auto fill > Activity log: each form Auto Apply filled for this
// client, the fields it missed, and what it learned. One page at a time, newest
// first. The server deletes logs older than 20 days when a newer one arrives.

interface MissedField {
  label: string;
  required: boolean;
  /** The profile has a value, but it could not be put into the form. */
  inProfile: boolean;
  file: boolean;
}

interface AnswerChange {
  question: string;
  answer: string;
  was: string;
  board: string;
  source: string;
  removed: boolean;
}

interface Activity {
  id: string;
  at: string;
  type: 'fill' | 'learned' | 'edited';
  by: string;
  board: string;
  url: string;
  jobTitle: string;
  company: string;
  version: string;
  filled: number;
  error: string;
  missed: MissedField[];
  changes: AnswerChange[];
  total: number;
}

interface ActivityPage {
  ok?: boolean;
  message?: string;
  items?: Activity[];
  nextBefore?: string | null;
}

export interface AutofillActivityProps {
  apiBaseUrl: string;
  clientName: string;
  onAddAnswer: (question: string) => void;
}

const FILTERS = [
  ['', 'Everything'],
  ['missed', 'Missed fields'],
  ['learned', 'Learned answers'],
  ['edited', 'Edits by the team'],
] as const;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}

function MissedRow({ field, onAddAnswer }: { field: MissedField; onAddAnswer: (question: string) => void }) {
  const why = field.inProfile ? 'The profile has this, but the form did not take it' : field.file ? 'No file was attached' : 'Autofill has no answer for this';
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-1.5">
      <div className="min-w-0 flex-1 basis-56">
        <p className="break-words text-sm text-gray-900">{field.label}</p>
        <p className="text-xs text-gray-500">{why}</p>
      </div>
      {!field.file && (
        <button
          type="button"
          onClick={() => onAddAnswer(field.label)}
          aria-label={`Add an answer to: ${field.label}`}
          className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-orange-700 hover:bg-orange-50 ${focusRing}`}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add answer
        </button>
      )}
    </li>
  );
}

function FillEntry({ entry, onAddAnswer }: { entry: Activity; onAddAnswer: (question: string) => void }) {
  const required = entry.missed.filter((m) => m.required);
  const optional = entry.missed.filter((m) => !m.required);
  const job = [entry.jobTitle, entry.company].filter((v, i, all) => v && all.indexOf(v) === i).join(', ') || hostOf(entry.url);
  return (
    <>
      <a href={entry.url} target="_blank" rel="noopener noreferrer" className={`inline-flex max-w-full items-start gap-1 rounded text-sm font-semibold text-gray-900 underline-offset-2 hover:underline ${focusRing}`}>
        <span className="min-w-0 break-words">{job}</span>
        <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gray-400" aria-label="(opens in a new tab)" />
      </a>
      <p className="mt-0.5 text-sm text-gray-600">
        Filled {plural(entry.filled, 'field')}
        {entry.missed.length === 0 && !entry.error && ', none missed'}
      </p>
      {entry.error && <p className="mt-1 break-words text-sm text-red-700">Autofill stopped: {entry.error}</p>}
      {required.length > 0 && (
        <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2">
          <p className="text-xs font-semibold text-amber-900">Missed {plural(required.length, 'required field')}</p>
          <ul className="divide-y divide-amber-100">
            {required.map((m) => (
              <MissedRow key={m.label} field={m} onAddAnswer={onAddAnswer} />
            ))}
          </ul>
        </div>
      )}
      {optional.length > 0 && (
        <details className="mt-2 rounded-lg border border-gray-200 px-3 py-2">
          <summary className={`cursor-pointer rounded text-xs font-medium text-gray-700 ${focusRing}`}>{plural(optional.length, 'optional field')} left empty</summary>
          <ul className="mt-1 divide-y divide-gray-100">
            {optional.map((m) => (
              <MissedRow key={m.label} field={m} onAddAnswer={onAddAnswer} />
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

function ChangesEntry({ entry }: { entry: Activity }) {
  return (
    <>
      <p className="text-sm font-semibold text-gray-900">
        {entry.type === 'learned' ? `Learned ${plural(entry.total, 'answer')}` : `Changed ${plural(entry.total, 'answer')}`}
      </p>
      <ul className="mt-1 divide-y divide-gray-100">
        {entry.changes.map((c) => (
          <li key={`${c.board}|${c.question}`} className="py-1.5">
            <p className="break-words text-sm text-gray-600">{c.question}</p>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              {c.was && <span className="break-words text-gray-400 line-through">{c.was}</span>}
              {c.removed ? <span className="font-medium text-red-700">Deleted</span> : <span className="break-words font-semibold text-gray-900">{c.answer}</span>}
              {entry.type === 'learned' && <SourceChip source={c.source} />}
              <span className="text-xs text-gray-500">{boardName(c.board)}</span>
            </div>
          </li>
        ))}
      </ul>
      {entry.total > entry.changes.length && <p className="mt-1 text-xs text-gray-500">and {entry.total - entry.changes.length} more</p>}
    </>
  );
}

const ICONS = { fill: ClipboardList, learned: GraduationCap, edited: Pencil };

const AutofillActivity = ({ apiBaseUrl, clientName, onAddAnswer }: AutofillActivityProps) => {
  const ids = useId();
  const [filter, setFilter] = useState('');
  const [items, setItems] = useState<Activity[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  // Only the latest request may change the list.
  const latest = useRef(0);

  const load = useCallback(
    async (before: string | null) => {
      const request = ++latest.current;
      setLoading(true);
      setError('');
      try {
        const query = new URLSearchParams({ limit: '20', ...(filter ? { type: filter } : {}), ...(before ? { before } : {}) });
        const res = await fetch(`${apiBaseUrl}/operations/autofill-activity?${query}`, {
          headers: { Authorization: `Bearer ${TokenManager.getStoredToken() || ''}` },
        }).catch(() => {
          throw new Error('Could not reach the server. Check your connection and try again.');
        });
        const page = (await res.json().catch(() => null)) as ActivityPage | null;
        if (request !== latest.current) return;
        if (!res.ok || !page?.items) {
          throw new Error(res.status === 401 ? 'Your session has ended. Open the client from Operations again.' : page?.message || 'The server could not answer. Try again in a minute.');
        }
        const rows = page.items;
        setItems((have) => (before ? [...have, ...rows] : rows));
        setNext(page.nextBefore ?? null);
        setLoaded(true);
      } catch (err) {
        if (request === latest.current) setError((err as Error).message);
      } finally {
        if (request === latest.current) setLoading(false);
      }
    },
    [apiBaseUrl, filter],
  );

  useEffect(() => {
    setItems([]);
    setNext(null);
    setLoaded(false);
    void load(null);
    return () => {
      latest.current += 1;
    };
  }, [load]);

  return (
    <section aria-labelledby={`${ids}-title`} className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 px-5 py-4">
        <div>
          <h3 id={`${ids}-title`} className="text-lg font-semibold text-gray-900">
            Activity log
          </h3>
          <p className="mt-0.5 max-w-2xl text-xs text-gray-600">
            Every form Auto Apply filled for {clientName}, what it missed and what it learned. Logs older than 20 days are deleted once newer ones arrive.
          </p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <select aria-label="Show" value={filter} onChange={(e) => setFilter(e.target.value)} className={`${inputClass} sm:w-48`}>
            {FILTERS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <button type="button" onClick={() => void load(null)} disabled={loading} className={quietButton}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      {!loaded && loading && (
        <div className="flex items-center justify-center gap-3 py-12 text-sm text-gray-600" role="status">
          <Loader2 className="h-5 w-5 animate-spin text-orange-500" aria-hidden="true" />
          Loading the log...
        </div>
      )}
      {error && !next && (
        <div role="alert" className="m-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </div>
      )}
      {loaded && items.length === 0 && (
        <p className="px-5 py-10 text-center text-sm text-gray-600">
          {filter ? 'Nothing of this kind in the log.' : 'Nothing logged yet. The first form filled with Auto Apply 1.22 or newer shows up here.'}
        </p>
      )}

      <ul className="divide-y divide-gray-100">
        {items.map((entry) => {
          const Icon = ICONS[entry.type] ?? ClipboardList;
          return (
            <li key={entry.id} className="flex items-start gap-3 px-5 py-4">
              <span className="mt-0.5 rounded-lg bg-gray-100 p-2 text-gray-600">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                {entry.type === 'fill' ? <FillEntry entry={entry} onAddAnswer={onAddAnswer} /> : <ChangesEntry entry={entry} />}
                <p className="mt-2 break-all text-xs text-gray-500">
                  {[formatMoment(entry.at), entry.board ? boardName(entry.board) : '', entry.by, entry.version ? `v${entry.version}` : ''].filter(Boolean).join(', ')}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
      {next && <LoadMore loaded={items.length} label="Load more" busy={loading} error={error} onMore={() => void load(next)} />}
      {loaded && !next && items.length > 20 && <p className="border-t border-gray-100 px-5 py-3 text-center text-xs text-gray-500">That is the whole log.</p>}
    </section>
  );
};

export default AutofillActivity;
