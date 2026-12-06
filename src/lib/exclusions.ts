/**
 * Exclusion-list code stays in the repo, but the daily job calls it only when
 * EXCLUSION_SCREENING=true. While that flag is off, health colors ignore these results.
 * A name match is never treated as confirmed. OIG says a name alone is not enough,
 * and this service does not collect SSNs.
 */

export type OigRow = {
  lastName: string;
  firstName: string;
  state: string;
  npi: string;
  upin: string;
  exclType: string;
};

export function parseOigCsv(text: string): OigRow[] {
  const lines = text.split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) return [];
  const headers = splitCsv(lines[0]).map((cell) => cell.trim().toUpperCase());
  const idx = (name: string) => headers.indexOf(name);
  const rows: OigRow[] = [];
  for (const line of lines.slice(1)) {
    const cells = splitCsv(line);
    const at = (name: string) => (idx(name) >= 0 ? (cells[idx(name)] ?? "").trim() : "");
    const npi = at("NPI").replace(/\D/g, "");
    rows.push({
      lastName: at("LASTNAME"),
      firstName: at("FIRSTNAME"),
      state: at("STATE").toUpperCase(),
      npi: npi.length === 10 && npi !== "0000000000" ? npi : "",
      upin: at("UPIN"),
      exclType: at("EXCLTYPE"),
    });
  }
  return rows;
}

export function matchExclusion(
  person: { first: string; last: string; state: string; npi?: string },
  entries: OigRow[],
): { confirmed: boolean; possible: boolean; detail: string } {
  const npi = (person.npi ?? "").replace(/\D/g, "");
  const first = person.first.trim().toUpperCase();
  const last = person.last.trim().toUpperCase();
  const state = person.state.trim().toUpperCase();
  if (npi.length === 10) {
    const hit = entries.find((row) => row.npi && row.npi === npi);
    if (hit) return { confirmed: true, possible: false, detail: `NPI match ${hit.exclType || ""}`.trim() };
  }
  if (first && last && state) {
    const hit = entries.find(
      (row) =>
        row.firstName.toUpperCase() === first &&
        row.lastName.toUpperCase() === last &&
        row.state === state,
    );
    if (hit) {
      return {
        confirmed: false,
        possible: true,
        detail: "Name and state match only. A person must review the official record.",
      };
    }
  }
  return { confirmed: false, possible: false, detail: "no match" };
}

export function interpretSamBody(json: unknown): { possible: boolean; detail: string } {
  if (!json || typeof json !== "object") return { possible: false, detail: "empty response" };
  const record = json as Record<string, unknown>;
  const total = Number(record.totalRecords ?? record.totalCount ?? 0);
  if (Number.isFinite(total) && total > 0) {
    return { possible: true, detail: "SAM.gov returned records for this name. A person must review them." };
  }
  return { possible: false, detail: "no match" };
}

export function splitPersonName(name: string): { first: string; last: string } {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return { first: parts[0] ?? "", last: "" };
  return { first: parts[0], last: parts[parts.length - 1] };
}

function splitCsv(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted && ch === '"' && line[i + 1] === '"') {
      cur += '"';
      i++;
      continue;
    }
    if (ch === '"') {
      quoted = !quoted;
      continue;
    }
    if (ch === "," && !quoted) {
      out.push(cur);
      cur = "";
      continue;
    }
    cur += ch;
  }
  out.push(cur);
  return out;
}
