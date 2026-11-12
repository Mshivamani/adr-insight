import type { AdrCase } from "./types";
import { countBy, derive, flatRows } from "./derive";

const FOOTER = "ADR Insight | Pharm.D Research Project | Educational and Research Use Only";

/** Attach the link to the page (Firefox/Android need this) and keep the URL alive long enough for slow mobile saves. */
export function download(blob: Blob, name: string) {
  if (!blob.size) throw new Error("The generated file was empty.");
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5 * 60_000);
}

function requireCases(cases: AdrCase[]) {
  if (!cases.length) throw new Error("There are no cases to export for the current selection.");
}

const stamp = () => new Date().toISOString().slice(0, 10);

export type ExportFile = { blob: Blob; name: string };

export function exportCsv(cases: AdrCase[], prefix = "adr-insight"): ExportFile {
  requireCases(cases);
  const rows = flatRows(cases);
  const first = rows[0];
  if (!first) throw new Error("There are no cases to export.");
  const headers = Object.keys(first);
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(","), ...rows.map((r) => headers.map((h) => esc((r as Record<string, unknown>)[h])).join(","))].join("\n");
  return { blob: new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }), name: `${prefix}-cases-${stamp()}.csv` };
}

export async function exportXlsx(cases: AdrCase[], prefix = "adr-insight"): Promise<ExportFile> {
  requireCases(cases);
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(flatRows(cases)), "Cases");
  const summary = [
    ...countBy(cases, (c) => derive(c).who).map((r) => ({ Scale: "WHO-UMC", Category: r.name, Count: r.value })),
    ...countBy(cases, (c) => derive(c).naranjo).map((r) => ({ Scale: "Naranjo", Category: r.name, Count: r.value })),
    ...countBy(cases, (c) => derive(c).severity).map((r) => ({ Scale: "Hartwig–Siegel", Category: r.name, Count: r.value })),
    ...countBy(cases, (c) => derive(c).preventability).map((r) => ({ Scale: "Schumock–Thornton", Category: r.name, Count: r.value })),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summary), "Summary");
  const name = `${prefix}-cases-${stamp()}.xlsx`;
  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
  return { blob: new Blob([out], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), name };
}

export async function exportPdf(cases: AdrCase[], opts: { title: string; demo: boolean; period: string; prefix?: string }): Promise<ExportFile> {
  requireCases(cases);
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;
  const doc = new jsPDF({ orientation: "landscape" });
  doc.setFontSize(16);
  doc.text(opts.title, 14, 16);
  doc.setFontSize(9);
  doc.text(`Generated ${new Date().toLocaleString()} · Period: ${opts.period} · Cases: ${cases.length}`, 14, 22);
  if (opts.demo) {
    doc.setTextColor(200, 40, 40);
    doc.text("DEMO DATA — fictional records for training only. Not real patients.", 14, 27);
    doc.setTextColor(0, 0, 0);
  }
  doc.text("Descriptive counts only. Interpretation requires qualified clinical review.", 14, 32);

  const sections: [string, { name: string; value: number }[]][] = [
    ["WHO-UMC causality", countBy(cases, (c) => derive(c).who)],
    ["Naranjo", countBy(cases, (c) => derive(c).naranjo)],
    ["Severity (Hartwig–Siegel)", countBy(cases, (c) => derive(c).severity)],
    ["Preventability (Schumock–Thornton)", countBy(cases, (c) => derive(c).preventability)],
    ["Outcome", countBy(cases, (c) => c.outcome)],
    ["System organ class", countBy(cases, (c) => c.soc)],
  ];
  const body = sections.flatMap(([s, rows]) =>
    rows.length ? rows.map((r, i) => [i === 0 ? s : "", r.name, r.value, `${((r.value / cases.length) * 100).toFixed(1)}%`]) : [[s, "Not assessed", "-", "-"]],
  );
  autoTable(doc, { startY: 36, head: [["Measure", "Category", "n", "%"]], body, styles: { fontSize: 8 }, headStyles: { fillColor: [42, 118, 190] } });

  const rows = flatRows(cases);
  doc.addPage();
  autoTable(doc, {
    startY: 14,
    head: [["Case", "Patient code", "Age", "Sex", "Reaction", "Drugs", "Seriousness", "WHO-UMC", "Naranjo", "Severity", "Preventability"]],
    body: rows.map((r) => [r["Case No"], r["Patient code"], r["Age group"], r.Sex, r.Reaction, r["Suspected drugs"], r["Seriousness review"], r["WHO-UMC"] || r["WHO review status"], r.Naranjo || r["Naranjo review status"], r.Severity || r["Hartwig review status"], r.Preventability || r["Schumock review status"]]),
    styles: { fontSize: 7 },
    headStyles: { fillColor: [42, 118, 190] },
  });
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.text(`${FOOTER} · Page ${i}/${pages}`, 14, doc.internal.pageSize.getHeight() - 6);
  }
  const name = `${opts.prefix ?? "adr-insight"}-report-${stamp()}.pdf`;
  return { blob: doc.output("blob"), name };
}
