/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and formats RFC 4180 CSV cells.
 */
export function sanitizeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const trimmedLeading = raw.replace(/^[\s]+/, "");
  const neutralized =
    trimmedLeading.length > 0 && /^[=+\-@\t\r]/.test(trimmedLeading)
      ? `'${raw}`
      : raw;
  const escaped = neutralized.replace(/"/g, '""');
  return /[",\r\n]/.test(escaped) ? `"${escaped}"` : escaped;
}

export function findingsToCsv(findings: any[]): string {
  const headers = [
    "id",
    "category",
    "classification_type",
    "severity",
    "vendor_name",
    "invoice_number",
    "currency",
    "variance_amount",
    "reviewer_status",
    "rule_applied",
  ];
  const rows = findings.map((f) =>
    [
      f.id,
      f.category,
      f.classification_type,
      f.severity,
      f.vendor_name,
      f.invoice_number,
      f.currency,
      f.variance_amount,
      f.reviewer_status,
      f.rule_applied,
    ]
      .map(sanitizeCsvCell)
      .join(",")
  );
  return [headers.join(","), ...rows].join("\n");
}

export function triggerTextDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
