import { formatIncidentTime, toDateInputString } from "./dates.js";

const CSV_COLUMNS = [
  "report_number",
  "incident_entry_id",
  "incident_date",
  "incident_time",
  "incident_timestamp_iso",
  "crime_area",
  "offense_category",
  "offense_description",
  "arrest_charge",
  "nearest_intersection",
  "neighborhood",
  "council_district",
  "police_precinct",
  "zip_code",
  "latitude",
  "longitude",
];

export function escapeCsvCell(value) {
  if (value == null) return "";
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildIncidentsCsv(incidents) {
  const sorted = [...incidents].sort((a, b) => b.occurredAt - a.occurredAt);
  const lines = [CSV_COLUMNS.join(",")];

  for (let i = 0; i < sorted.length; i++) {
    const inc = sorted[i];
    const row = [
      inc.reportNumber === "N/A" ? "" : inc.reportNumber,
      inc.entryId,
      Number.isFinite(inc.occurredAt) ? toDateInputString(inc.occurredAt) : "",
      Number.isFinite(inc.occurredAt) ? formatIncidentTime(inc.occurredAt) : "",
      Number.isFinite(inc.occurredAt)
        ? new Date(inc.occurredAt).toISOString()
        : "",
      inc.area,
      inc.category,
      inc.description,
      inc.charge,
      inc.intersection === "Nearest Intersection Unavailable"
        ? ""
        : inc.intersection,
      inc.neighborhood || "",
      inc.councilDistrict || "",
      inc.precinct || "",
      inc.zipCode || "",
      inc.lat,
      inc.lng,
    ];
    lines.push(row.map(escapeCsvCell).join(","));
  }

  return lines.join("\r\n");
}

function slugify(text) {
  return String(text || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function buildCsvFilename({
  dateRange = [],
  councilDistrict = "",
  neighborhood = "",
} = {}) {
  const parts = ["detroit-crime-incidents"];
  if (councilDistrict) {
    parts.push(`district-${slugify(councilDistrict)}`);
  }
  if (neighborhood) {
    parts.push(slugify(neighborhood));
  }
  if (dateRange[0] && dateRange[1]) {
    parts.push(`${dateRange[0]}_to_${dateRange[1]}`);
  }
  return `${parts.join("_")}.csv`;
}

export function downloadIncidentsCsv(incidents, filterMeta = {}) {
  if (!Array.isArray(incidents) || incidents.length === 0) return;
  const csvContent = "\uFEFF" + buildIncidentsCsv(incidents);
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const filename = buildCsvFilename(filterMeta);

  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
