import Papa from "papaparse";

export interface ParsedCsvResult {
  headers: string[];
  rows: Record<string, string>[];
  errors: string[];
}

export function parseCsvData(csvText: string): ParsedCsvResult {
  const trimmed = (csvText || "").trim();
  if (!trimmed) {
    return { headers: [], rows: [], errors: [] };
  }

  const parsed = Papa.parse<Record<string, string>>(trimmed, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim(),
    transform: (val) => val.trim(),
  });

  const headers = (parsed.meta.fields || []).filter(Boolean);
  const rows = (parsed.data || []).filter((row) =>
    Object.values(row).some((v) => String(v ?? "").trim() !== "")
  );
  const errors = (parsed.errors || []).map(
    (e) => `Row ${e.row ?? "?"}: ${e.message}`
  );

  return { headers, rows, errors };
}

export function makeCsvRowSlug(
  row: Record<string, string>,
  index: number
): string {
  const padded = String(index + 1).padStart(3, "0");
  const firstVal =
    row.number ||
    row.bib ||
    row.id ||
    row.batch_code ||
    row.room_code ||
    Object.values(row)[0] ||
    "item";
  const clean = String(firstVal)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24);
  return `row-${padded}_${clean || "entry"}`;
}
