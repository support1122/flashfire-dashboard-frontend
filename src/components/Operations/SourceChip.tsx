// Where an autofill answer came from.
const SOURCES: Record<string, { label: string; tone: string; title: string }> = {
  typed: { label: 'Typed on a form', tone: 'border-sky-200 bg-sky-50 text-sky-800', title: 'A person answered this on an application' },
  corrected: { label: 'Corrected', tone: 'border-amber-200 bg-amber-50 text-amber-800', title: 'A person changed what autofill had filled' },
  dashboard: { label: 'Set here', tone: 'border-emerald-200 bg-emerald-50 text-emerald-800', title: 'An operator set this in the dashboard' },
  filled: { label: 'Filled by autofill', tone: 'border-gray-200 bg-gray-50 text-gray-600', title: 'Autofill gave this answer and nobody changed it' },
  profile: { label: 'Client profile', tone: 'border-gray-200 bg-gray-50 text-gray-600', title: 'From the client profile, nothing newer was learned' },
};

export default function SourceChip({ source }: { source: string }) {
  const s = SOURCES[source];
  if (!s) return null;
  return (
    <span title={s.title} className={`inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium ${s.tone}`}>
      {s.label}
    </span>
  );
}
