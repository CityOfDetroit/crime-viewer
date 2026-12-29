const DAY_MS = 86_400_000;

export function toDateInputString(dateOrMs) {
  const d = dateOrMs instanceof Date ? dateOrMs : new Date(dateOrMs);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseStartOfDayMs(dateStr) {
  if (!dateStr) return NaN;
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
}

export function parseEndOfDayMs(dateStr) {
  if (!dateStr) return NaN;
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
}

export function getDateLimits(now = new Date()) {
  const maxDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const minDate = new Date(
    now.getFullYear() - 1,
    now.getMonth(),
    now.getDate()
  );
  return {
    minDateStr: toDateInputString(minDate),
    maxDateStr: toDateInputString(maxDate),
    minMs: minDate.getTime(),
    maxMs: parseEndOfDayMs(toDateInputString(maxDate)),
  };
}

export function getDefaultDateRange(now = new Date()) {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const start = new Date(end.getTime() - 14 * DAY_MS);
  return [toDateInputString(start), toDateInputString(end)];
}

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
});

const timeFormatter = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

export function formatIncidentDate(ms) {
  if (!Number.isFinite(ms)) return "Unknown date";
  return dateFormatter.format(new Date(ms));
}

export function formatIncidentTime(ms) {
  if (!Number.isFinite(ms)) return "Unknown time";
  return timeFormatter.format(new Date(ms));
}
