export function parseInviteCsv(text: string): { name: string; email: string }[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const rows: { name: string; email: string }[] = [];
  for (const line of lines) {
    const cells = splitCsv(line).map((cell) => cell.trim());
    if (!cells.length) continue;
    const joined = cells.join(" ").toLowerCase();
    if (joined.includes("email") && rows.length === 0) continue;
    const emailCell = cells.find((cell) => cell.includes("@")) ?? "";
    const email = emailCell.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) continue;
    const name = cells.filter((cell) => cell.toLowerCase() !== email).join(" ").trim() || email;
    rows.push({ name, email });
  }
  return rows;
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

export function toCsv(rows: string[][]): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const value = cell ?? "";
          return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
        })
        .join(","),
    )
    .join("\n");
}
