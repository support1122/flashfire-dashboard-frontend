// Shared by the views of Operations > Auto fill.

export const ALL_BOARDS = '*';
// Names for the board ids the extension uses. Any other board is a company's own
// site and is shown by its host name.
export const BOARD_NAMES: Record<string, string> = {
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
export const boardName = (board: string) =>
  board === ALL_BOARDS ? 'All job boards' : BOARD_NAMES[board] || (board.includes('.') ? board : board.charAt(0).toUpperCase() + board.slice(1));

export const focusRing = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2';
export const inputClass =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-200 disabled:cursor-not-allowed disabled:bg-gray-50';
export const quietButton = `inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`;
export const mainButton = `inline-flex items-center justify-center gap-1.5 rounded-lg bg-orange-500 px-3 py-2 text-sm font-semibold text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`;

export function formatDay(iso: string | null): string {
  const date = iso ? new Date(iso) : null;
  if (!date || Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatMoment(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}
