import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, Pencil, Plus, RefreshCw, RotateCcw, Search, Trash2, Zap } from 'lucide-react';
import { TokenManager } from '../../utils/tokenManager.ts';
import { toastUtils } from '../../utils/toast.ts';

// Operations > Auto fill: what the FlashFire Auto Apply extension has learned for
// this client, and the place to correct it. The extension sends every answer given
// on an application; it asks for this list again right before it fills a form, so a
// change made here is on the next form.
//
// Auth is the client session Operations opened (the bearer token). It names the
// client, so no email is sent to choose one, and a client's own login gets 403.

export interface AutofillAnswersProps {
  apiBaseUrl: string;
  clientEmail: string;
  clientName?: string;
  operatorEmail: string;
}

type AnswerSource = 'typed' | 'corrected' | 'dashboard' | 'filled' | 'profile' | '';

interface ClientDetail {
  field: string;
  label: string;
  hint: string;
  options: string[] | null;
  value: string;
  profileValue: string;
  source: AnswerSource;
  board: string;
  savedAt: string | null;
  by: string;
}

interface LearnedAnswer {
  id: string;
  question: string;
  answer: string | string[];
  multiple: boolean;
  board: string;
  host: string;
  source: AnswerSource;
  uses: number;
  lastUsedAt: string | null;
  savedAt: string;
  by: string;
  replacedBy: string;
}

interface AnswersResponse {
  ok?: boolean;
  message?: string;
  details?: ClientDetail[];
  answers?: LearnedAnswer[];
}

interface AnswersData {
  details: ClientDetail[];
  answers: LearnedAnswer[];
}

const ALL_BOARDS = '*';
// Names for the board ids the extension uses. Any other board is a company's own
// site and is shown by its host name.
const BOARD_NAMES: Record<string, string> = {
  greenhouse: 'Greenhouse',
  workday: 'Workday',
  lever: 'Lever',
  ashby: 'Ashby',
  workable: 'Workable',
  smartrecruiters: 'SmartRecruiters',
  icims: 'iCIMS',
  oracle: 'Oracle HCM',
  successfactors: 'SuccessFactors',
  bamboohr: 'BambooHR',
  jobvite: 'Jobvite',
  taleo: 'Taleo',
  personio: 'Personio',
  teamtailor: 'Teamtailor',
  recruitee: 'Recruitee',
  jazzhr: 'JazzHR',
  breezy: 'Breezy HR',
  adp: 'ADP',
  ultipro: 'UltiPro / UKG',
  dayforce: 'Dayforce',
  paylocity: 'Paylocity',
  rippling: 'Rippling',
  seek: 'Seek',
};
const boardName = (board: string) =>
  board === ALL_BOARDS ? 'All job boards' : BOARD_NAMES[board] || (board.includes('.') ? board : board.charAt(0).toUpperCase() + board.slice(1));

const SOURCES: Record<string, { label: string; tone: string; title: string }> = {
  typed: { label: 'Typed on a form', tone: 'border-sky-200 bg-sky-50 text-sky-800', title: 'A person answered this on an application' },
  corrected: { label: 'Corrected', tone: 'border-amber-200 bg-amber-50 text-amber-800', title: 'A person changed what autofill had filled' },
  dashboard: { label: 'Set here', tone: 'border-emerald-200 bg-emerald-50 text-emerald-800', title: 'An operator set this in the dashboard' },
  filled: { label: 'Filled by autofill', tone: 'border-gray-200 bg-gray-50 text-gray-600', title: 'Autofill gave this answer and nobody changed it' },
  profile: { label: 'Client profile', tone: 'border-gray-200 bg-gray-50 text-gray-600', title: 'From the client profile, nothing newer was learned' },
};

const PAGE_SIZE = 50;
const focusRing = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2';
const inputClass =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-200 disabled:cursor-not-allowed disabled:bg-gray-50';
const quietButton = `inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`;
const mainButton = `inline-flex items-center justify-center gap-1.5 rounded-lg bg-orange-500 px-3 py-2 text-sm font-semibold text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`;

function formatDay(iso: string | null): string {
  const date = iso ? new Date(iso) : null;
  if (!date || Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

const answerText = (answer: string | string[]) => (Array.isArray(answer) ? answer.join(', ') : answer);

function SourceChip({ source }: { source: AnswerSource }) {
  const s = SOURCES[source];
  if (!s) return null;
  return (
    <span title={s.title} className={`inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium ${s.tone}`}>
      {s.label}
    </span>
  );
}

/** One client detail: the value autofill uses, editable in place. */
function DetailRow({
  detail,
  busy,
  onSave,
  onReset,
}: {
  detail: ClientDetail;
  busy: boolean;
  onSave: (value: string) => void;
  onReset: () => void;
}) {
  const inputId = useId();
  const [draft, setDraft] = useState(detail.value);
  useEffect(() => setDraft(detail.value), [detail.value]);

  const dirty = draft.trim() !== detail.value;
  const learned = detail.source !== '' && detail.source !== 'profile';
  const about = [
    learned && detail.board && detail.board !== ALL_BOARDS ? boardName(detail.board) : '',
    detail.by,
    formatDay(detail.savedAt),
  ].filter(Boolean);
  // A profile value that is not one of the choices ("Yes, H1B") still has to show.
  const options = detail.options && detail.value && !detail.options.includes(detail.value) ? [detail.value, ...detail.options] : detail.options;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (dirty && draft.trim()) onSave(draft.trim());
      }}
      className="grid gap-x-4 gap-y-2 px-5 py-3 md:grid-cols-[13rem_minmax(0,1fr)_minmax(0,1fr)] md:items-center"
    >
      <label htmlFor={inputId} className="text-sm font-medium text-gray-900">
        {detail.label}
      </label>
      <div className="flex items-center gap-2">
        {options ? (
          <select id={inputId} value={draft} disabled={busy} onChange={(e) => setDraft(e.target.value)} className={inputClass}>
            {!detail.value && <option value="">Not set</option>}
            {options.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        ) : (
          <input id={inputId} type="text" value={draft} maxLength={300} disabled={busy} placeholder={detail.hint} onChange={(e) => setDraft(e.target.value)} className={inputClass} />
        )}
        {dirty && (
          <button type="submit" disabled={busy || !draft.trim()} className={mainButton}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Save
          </button>
        )}
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-500">
        <SourceChip source={detail.source} />
        {about.length > 0 && <span className="break-all">{about.join(', ')}</span>}
        {learned && (
          <button
            type="button"
            onClick={onReset}
            disabled={busy}
            title={detail.profileValue ? `The profile says: ${detail.profileValue}` : 'The profile has no value for this'}
            className={`inline-flex items-center gap-1 rounded font-medium text-gray-700 underline-offset-2 hover:underline disabled:opacity-50 ${focusRing}`}
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Back to profile
          </button>
        )}
      </div>
    </form>
  );
}

type Editing = { kind: 'add' } | { kind: 'edit'; answer: LearnedAnswer } | { kind: 'delete'; answer: LearnedAnswer } | { kind: 'reset'; detail: ClientDetail };

const AutofillAnswers = ({ apiBaseUrl, clientEmail, clientName, operatorEmail }: AutofillAnswersProps) => {
  const ids = useId();
  const [data, setData] = useState<AnswersData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(''); // which control is saving
  const [search, setSearch] = useState('');
  const [boardFilter, setBoardFilter] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [form, setForm] = useState({ question: '', answer: '', board: ALL_BOARDS });
  const [formError, setFormError] = useState('');
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  // Answers for a client who is no longer on screen are dropped.
  const activeClient = useRef(clientEmail);

  const call = useCallback(
    async (method: 'GET' | 'PUT' | 'DELETE', path = '', body?: Record<string, unknown>): Promise<AnswersData> => {
      let res: Response;
      try {
        res = await fetch(`${apiBaseUrl}/operations/autofill-answers${path}`, {
          method,
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TokenManager.getStoredToken() || ''}` },
          body: body ? JSON.stringify(body) : undefined,
        });
      } catch {
        throw new Error('Could not reach the server. Check your connection and try again.');
      }
      const parsed = (await res.json().catch(() => null)) as AnswersResponse | null;
      if (!res.ok || !parsed?.ok || !parsed.details || !parsed.answers) {
        if (res.status === 401) throw new Error('Your session has ended. Open the client from Operations again.');
        throw new Error(parsed?.message || 'The server could not answer. Try again in a minute.');
      }
      return { details: parsed.details, answers: parsed.answers };
    },
    [apiBaseUrl],
  );

  const load = useCallback(async () => {
    const forClient = clientEmail;
    setLoading(true);
    setLoadError('');
    try {
      const next = await call('GET');
      if (activeClient.current === forClient) setData(next);
    } catch (err) {
      if (activeClient.current === forClient) setLoadError((err as Error).message);
    } finally {
      if (activeClient.current === forClient) setLoading(false);
    }
  }, [call, clientEmail]);

  useEffect(() => {
    activeClient.current = clientEmail;
    setData(null);
    setEditing(null);
    setSearch('');
    setBoardFilter('');
    setLimit(PAGE_SIZE);
    if (clientEmail) void load();
  }, [clientEmail, load]);

  // Drive the native dialog from state so Escape and the buttons agree.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (editing && !dialog.open) dialog.showModal();
    else if (!editing && dialog.open) dialog.close();
  }, [editing]);

  /** Runs one change and shows the list the server sends back. True when it worked. */
  const change = async (key: string, done: string, run: () => Promise<AnswersData>, onError: (message: string) => void) => {
    const forClient = clientEmail;
    setBusy(key);
    try {
      const next = await run();
      if (activeClient.current !== forClient) return;
      setData(next);
      setEditing(null);
      toastUtils.success(done);
    } catch (err) {
      if (activeClient.current === forClient) onError((err as Error).message);
    } finally {
      setBusy('');
    }
  };

  const openAdd = () => {
    setForm({ question: '', answer: '', board: ALL_BOARDS });
    setFormError('');
    setEditing({ kind: 'add' });
  };
  const openEdit = (answer: LearnedAnswer) => {
    setForm({ question: answer.question, answer: Array.isArray(answer.answer) ? answer.answer.join('\n') : answer.answer, board: answer.board });
    setFormError('');
    setEditing({ kind: 'edit', answer });
  };
  const openConfirm = (next: Editing) => {
    setFormError('');
    setEditing(next);
  };

  const submitDialog = (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setFormError('');
    if (editing.kind === 'delete') {
      void change('dialog', 'Answer deleted.', () => call('DELETE', `/${editing.answer.id}`), setFormError);
    } else if (editing.kind === 'reset') {
      void change('dialog', `${editing.detail.label} is back to the client profile.`, () => call('DELETE', `/field-${editing.detail.field}`), setFormError);
    } else {
      const answer = editing.kind === 'edit' && editing.answer.multiple ? form.answer.split('\n').map((a) => a.trim()).filter(Boolean) : form.answer.trim();
      const target = editing.kind === 'edit' ? { id: editing.answer.id } : { question: form.question.trim() };
      void change('dialog', 'Saved. The next form uses it.', () => call('PUT', '', { ...target, answer, board: form.board, operatorEmail }), setFormError);
    }
  };

  const saveDetail = (detail: ClientDetail, value: string) =>
    void change(`detail-${detail.field}`, `${detail.label} saved. The next form uses it.`, () => call('PUT', '', { field: detail.field, answer: value, operatorEmail }), toastUtils.error);

  const usedBoards = useMemo(() => [...new Set((data?.answers ?? []).map((a) => a.board))].sort((a, b) => boardName(a).localeCompare(boardName(b))), [data]);
  const boardChoices = useMemo(
    () => [ALL_BOARDS, ...[...new Set([...Object.keys(BOARD_NAMES), ...usedBoards])].filter((b) => b !== ALL_BOARDS).sort((a, b) => boardName(a).localeCompare(boardName(b)))],
    [usedBoards],
  );
  const matches = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    return (data?.answers ?? []).filter((a) => {
      if (boardFilter && a.board !== boardFilter) return false;
      const text = `${a.question} ${answerText(a.answer)}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
  }, [data, search, boardFilter]);

  const who = clientName?.trim() || clientEmail;
  const saving = busy === 'dialog';
  const multiple = editing?.kind === 'edit' && editing.answer.multiple;

  return (
    <>
      <div className="space-y-6">
        <section aria-labelledby={`${ids}-details`} className="overflow-hidden rounded-2xl border border-orange-200/80 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-orange-100 bg-gradient-to-r from-orange-50/90 to-amber-50/70 px-5 py-4">
            <div className="flex min-w-0 items-center gap-2">
              <Zap className="h-5 w-5 shrink-0 text-orange-600" aria-hidden="true" />
              <div className="min-w-0">
                <h3 id={`${ids}-details`} className="text-lg font-semibold text-gray-900">
                  Client details
                </h3>
                <p className="text-xs text-orange-800/80">What Auto Apply fills in for {who}, however a form words the question</p>
              </div>
            </div>
            <button type="button" onClick={() => void load()} disabled={loading} className={quietButton}>
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Refresh
            </button>
          </div>

          {loadError && (
            <div role="alert" className="m-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {loadError}
            </div>
          )}
          {!data && loading && (
            <div className="flex items-center justify-center gap-3 py-12 text-sm text-gray-600" role="status">
              <Loader2 className="h-5 w-5 animate-spin text-orange-500" aria-hidden="true" />
              Loading what autofill knows...
            </div>
          )}
          {data && (
            <div className="divide-y divide-gray-100">
              {data.details.map((d) => (
                <DetailRow key={d.field} detail={d} busy={busy === `detail-${d.field}`} onSave={(v) => saveDetail(d, v)} onReset={() => openConfirm({ kind: 'reset', detail: d })} />
              ))}
            </div>
          )}
        </section>

        {data && (
          <section aria-labelledby={`${ids}-answers`} className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
            <div className="border-b border-gray-100 px-5 py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 id={`${ids}-answers`} className="text-lg font-semibold text-gray-900">
                    Learned answers <span className="font-normal text-gray-500">({data.answers.length})</span>
                  </h3>
                  <p className="mt-0.5 max-w-2xl text-xs text-gray-600">
                    From this client&apos;s applications. An answer a person gave is used on the same job board, and fills empty fields on others. One set for all job boards is used everywhere. Essays, consent boxes and ID numbers are never kept.
                  </p>
                </div>
                <button type="button" onClick={openAdd} className={mainButton}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add answer
                </button>
              </div>
              {data.answers.length > 0 && (
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-gray-400" aria-hidden="true" />
                    <input
                      type="search"
                      aria-label="Search questions and answers"
                      placeholder="Search questions and answers"
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setLimit(PAGE_SIZE);
                      }}
                      className={`${inputClass} pl-9`}
                    />
                  </div>
                  <select
                    aria-label="Job board"
                    value={boardFilter}
                    onChange={(e) => {
                      setBoardFilter(e.target.value);
                      setLimit(PAGE_SIZE);
                    }}
                    className={`${inputClass} sm:w-56`}
                  >
                    <option value="">Every job board</option>
                    {usedBoards.map((b) => (
                      <option key={b} value={b}>
                        {b === ALL_BOARDS ? 'Set for all job boards' : boardName(b)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {data.answers.length === 0 && (
              <p className="px-5 py-10 text-center text-sm text-gray-600">
                Nothing learned yet. Answers appear here after the first application sent with Auto Apply 1.21 or newer.
              </p>
            )}
            {data.answers.length > 0 && matches.length === 0 && <p className="px-5 py-10 text-center text-sm text-gray-600">No answer matches this search.</p>}

            <ul className="divide-y divide-gray-100">
              {matches.slice(0, limit).map((a) => (
                <li key={a.id} className="flex items-start gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm text-gray-600">{a.question}</p>
                    <p className={`mt-0.5 whitespace-pre-wrap break-words text-sm font-semibold ${a.replacedBy ? 'text-gray-400 line-through' : 'text-gray-900'}`}>{answerText(a.answer)}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-500">
                      <span className="inline-flex items-center rounded-full border border-gray-200 bg-white px-2 py-0.5 font-medium text-gray-700">{boardName(a.board)}</span>
                      <SourceChip source={a.source} />
                      <span className="break-all">
                        {[a.uses > 0 ? `Sent ${a.uses} ${a.uses === 1 ? 'time' : 'times'}` : '', a.lastUsedAt ? `last ${formatDay(a.lastUsedAt)}` : formatDay(a.savedAt), a.by].filter(Boolean).join(', ')}
                      </span>
                    </div>
                    {a.replacedBy && <p className="mt-1 text-xs text-amber-800">Not used: {a.replacedBy} above is newer.</p>}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button type="button" onClick={() => openEdit(a)} aria-label={`Edit the answer to: ${a.question}`} title="Edit" className={`rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900 ${focusRing}`}>
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openConfirm({ kind: 'delete', answer: a })}
                      aria-label={`Delete the answer to: ${a.question}`}
                      title="Delete"
                      className={`rounded-lg p-2 text-gray-500 hover:bg-red-50 hover:text-red-700 ${focusRing}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            {matches.length > limit && (
              <div className="border-t border-gray-100 px-5 py-3 text-center">
                <button type="button" onClick={() => setLimit((n) => n + PAGE_SIZE)} className={quietButton}>
                  Show more ({matches.length - limit} left)
                </button>
              </div>
            )}
          </section>
        )}
      </div>

      <dialog
        ref={dialogRef}
        aria-labelledby={`${ids}-dialog`}
        onCancel={(e) => {
          e.preventDefault();
          if (!saving) setEditing(null);
        }}
        className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl border border-gray-200 p-0 shadow-xl backdrop:bg-gray-900/40"
      >
        {editing && (
          <form onSubmit={submitDialog} className="p-6">
            <h4 id={`${ids}-dialog`} className="text-lg font-semibold text-gray-900">
              {editing.kind === 'add' && 'Add an answer'}
              {editing.kind === 'edit' && 'Edit the answer'}
              {editing.kind === 'delete' && 'Delete this answer?'}
              {editing.kind === 'reset' && `Use the profile's ${editing.detail.label.toLowerCase()}?`}
            </h4>

            {editing.kind === 'delete' && (
              <p className="mt-2 break-words text-sm text-gray-600">
                Autofill forgets &quot;{answerText(editing.answer.answer)}&quot; for &quot;{editing.answer.question}&quot;. It can learn a new answer from the next application.
              </p>
            )}
            {editing.kind === 'reset' && (
              <p className="mt-2 break-words text-sm text-gray-600">
                Autofill forgets &quot;{editing.detail.value}&quot; and every learned answer to this question.{' '}
                {editing.detail.profileValue ? `It fills "${editing.detail.profileValue}" from the client profile again.` : 'The client profile has no value for it, so the field stays empty.'}
              </p>
            )}
            {(editing.kind === 'add' || editing.kind === 'edit') && (
              <div className="mt-4 space-y-4">
                <div>
                  <label htmlFor={`${ids}-q`} className="mb-1 block text-sm font-medium text-gray-900">
                    Question
                  </label>
                  {editing.kind === 'add' ? (
                    <input id={`${ids}-q`} type="text" autoFocus required maxLength={250} value={form.question} placeholder="As the form asks it" onChange={(e) => setForm((f) => ({ ...f, question: e.target.value }))} className={inputClass} />
                  ) : (
                    <p id={`${ids}-q`} className="break-words text-sm text-gray-600">
                      {editing.answer.question}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor={`${ids}-a`} className="mb-1 block text-sm font-medium text-gray-900">
                    Answer
                  </label>
                  <textarea id={`${ids}-a`} rows={multiple ? 4 : 2} autoFocus={editing.kind === 'edit'} required maxLength={multiple ? undefined : 300} value={form.answer} onChange={(e) => setForm((f) => ({ ...f, answer: e.target.value }))} className={`${inputClass} resize-y`} />
                  <p className="mt-1 text-xs text-gray-500">{multiple ? 'One option per line, worded as on the form.' : 'For a dropdown, use the wording of the option.'}</p>
                </div>
                <div>
                  <label htmlFor={`${ids}-b`} className="mb-1 block text-sm font-medium text-gray-900">
                    Use it on
                  </label>
                  <select id={`${ids}-b`} value={form.board} onChange={(e) => setForm((f) => ({ ...f, board: e.target.value }))} className={inputClass}>
                    {boardChoices.map((b) => (
                      <option key={b} value={b}>
                        {boardName(b)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {formError && (
              <p role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {formError}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} disabled={saving} className={quietButton}>
                Cancel
              </button>
              <button type="submit" disabled={saving} className={editing.kind === 'delete' ? `${mainButton} !bg-red-600 hover:!bg-red-700` : mainButton}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {editing.kind === 'delete' ? 'Delete' : editing.kind === 'reset' ? 'Use profile value' : 'Save'}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
};

export default AutofillAnswers;
