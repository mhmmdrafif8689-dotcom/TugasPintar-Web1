export const WIB_TIMEZONE = 'Asia/Jakarta';

/**
 * Formats an ISO timestamp into Indonesian WIB (Asia/Jakarta) date & time.
 */
export function formatWibDateTime(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';

  const formatter = new Intl.DateTimeFormat('id-ID', {
    timeZone: WIB_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  return `${formatter.format(date)} WIB`;
}

export function formatWibShortDate(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('id-ID', {
    timeZone: WIB_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/**
 * Returns current WIB clock string for header clarity.
 */
export function getCurrentWibClock(): string {
  const formatter = new Intl.DateTimeFormat('id-ID', {
    timeZone: WIB_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `${formatter.format(new Date())} WIB`;
}

/**
 * Determines whether a submission timestamp is past the assignment deadline.
 * Both timestamps are UTC/ISO instants so comparison accurately reflects Asia/Jakarta WIB deadlines.
 */
export function isPastWibDeadline(deadlineIso: string, referenceIso?: string): boolean {
  const deadlineMs = new Date(deadlineIso).getTime();
  const refMs = referenceIso ? new Date(referenceIso).getTime() : Date.now();
  if (Number.isNaN(deadlineMs) || Number.isNaN(refMs)) return false;
  return refMs > deadlineMs;
}

/**
 * Converts an ISO timestamp to `YYYY-MM-DDTHH:mm` in Asia/Jakarta (UTC+7)
 * for `<input type="datetime-local" />`.
 */
export function toWibInputValue(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: WIB_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
}

/**
 * Interprets a `YYYY-MM-DDTHH:mm` string from `<input type="datetime-local" />`
 * strictly as Asia/Jakarta (+07:00) and converts to an ISO UTC string.
 */
export function fromWibInputToIso(wibLocalValue: string): string {
  if (!wibLocalValue) return new Date().toISOString();
  const normalized = wibLocalValue.length === 16 ? `${wibLocalValue}:00` : wibLocalValue;
  const parsed = new Date(`${normalized}+07:00`);
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}
