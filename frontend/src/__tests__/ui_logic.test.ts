import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import {
  api,
  formatMoney,
  API_BASE,
  buildPaginationQuery,
  isPotentialAnomaly,
} from "../lib/api";
import {
  computeCategoryBreakdown,
  computeClassificationSummary,
  computeSeverityBreakdown,
} from "../lib/analytics";
import { findingsToCsv, sanitizeCsvCell } from "../lib/exportUtils";

describe("ABIFR Frontend Financial Formatting, Pagination & Cookie Security", () => {
  it("formats currency-tagged amounts without fabricating or altering precision", () => {
    expect(formatMoney("1250.50", "USD")).toBe("USD 1250.50");
    expect(formatMoney("12.345", "KWD")).toBe("KWD 12.345");
    expect(formatMoney(null, "USD")).toBe("—");
    expect(formatMoney(undefined, "EUR")).toBe("—");
  });

  it("defaults to isolated Rust backend port 14800", () => {
    expect(API_BASE).toContain(":14800/api/v1");
  });

  it("clamps pagination limit (1..200) and non-negative offset safely", () => {
    expect(buildPaginationQuery(25, 50)).toBe("limit=25&offset=50");
    expect(buildPaginationQuery(999, -10)).toBe("limit=200&offset=0");
    expect(buildPaginationQuery(0, 12.8)).toBe("limit=1&offset=12");
  });

  it("distinguishes potential anomalies from confirmed rule violations", () => {
    expect(isPotentialAnomaly({ classification_type: "potential_anomaly" })).toBe(true);
    expect(isPotentialAnomaly({ classification_type: "probable_duplicate" })).toBe(true);
    expect(isPotentialAnomaly({ classification_type: "unresolved_discrepancy" })).toBe(true);
    expect(isPotentialAnomaly({ classification_type: "confirmed_rule_violation" })).toBe(false);
    expect(isPotentialAnomaly({ classification_type: "exact_duplicate" })).toBe(false);
  });

  it("never stores session JWTs in sessionStorage or localStorage and enforces credentials + CSRF", () => {
    const apiSource = fs.readFileSync(
      path.resolve(__dirname, "../lib/api.ts"),
      "utf-8"
    );
    expect(apiSource).not.toMatch(/sessionStorage\.(setItem|getItem)/);
    expect(apiSource).not.toMatch(/localStorage\.(setItem|getItem)/);
    expect(apiSource).toContain('credentials: "include"');
    expect(apiSource).toContain("X-CSRF-Token");
  });

  it("serves synthetic segregated-currency data in Interactive Demo Mode without hitting network", async () => {
    api.setDemoMode(true);
    try {
      const ov = await api.request("/dashboard/overview");
      expect(ov.currency_breakdown.map((b: any) => b.currency)).toEqual(["USD", "EUR"]);
      const fnds = await api.request("/findings?category=CONTRACT_PRICE_MISMATCH");
      expect(fnds.findings.length).toBe(1);
      expect(fnds.findings[0].vendor_name).toContain("[DEMO]");
      const rev = await api.request("/findings/fnd-demo-1/review", {
        method: "POST",
        body: JSON.stringify({ action: "approve", notes: "Demo review" }),
      });
      expect(rev.reviewer_status).toBe("approved");
    } finally {
      api.setDemoMode(false);
    }
  });

  it("computes severity, category, and classification analytics deterministically without fabrication", () => {
    const sample = [
      { severity: "critical", category: "CONTRACT_PRICE_MISMATCH" },
      { severity: "high", category: "CONTRACT_PRICE_MISMATCH" },
      { severity: "medium", category: "TAX_MISMATCH" },
      { severity: "low", category: "EXTRACTION_UNCERTAIN" },
    ];
    const sev = computeSeverityBreakdown(sample);
    expect(sev.map((s) => [s.severity, s.count, s.pct])).toEqual([
      ["critical", 1, 25],
      ["high", 1, 25],
      ["medium", 1, 25],
      ["low", 1, 25],
    ]);

    const cats = computeCategoryBreakdown(sample, 2);
    expect(cats).toEqual([
      { category: "CONTRACT_PRICE_MISMATCH", count: 2, pct: 50 },
      { category: "EXTRACTION_UNCERTAIN", count: 1, pct: 25 },
    ]);

    const cls = computeClassificationSummary({
      findings: { confirmed: 3, potential: 1, unresolved: 0 },
    });
    expect(cls).toEqual({
      total: 4,
      confirmed: 3,
      potential: 1,
      unresolved: 0,
      confirmedPct: 75,
      potentialPct: 25,
      unresolvedPct: 0,
    });
  });

  it("sanitizes CSV formula injection characters (CWE-1236) and exports filtered findings safely", () => {
    expect(sanitizeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(sanitizeCsvCell("+SUM(A1:A2)")).toBe("'+SUM(A1:A2)");
    expect(sanitizeCsvCell("-10+20")).toBe("'-10+20");
    expect(sanitizeCsvCell("@HYPERLINK(1)")).toBe("'@HYPERLINK(1)");
    expect(sanitizeCsvCell('Vendor, "Inc"')).toBe('"Vendor, ""Inc"""');

    const csv = findingsToCsv([
      {
        id: "f-1",
        category: "CONTRACT_PRICE_MISMATCH",
        classification_type: "confirmed_rule_violation",
        severity: "critical",
        vendor_name: "=EVIL()",
        invoice_number: "INV-100",
        currency: "USD",
        variance_amount: "250.00",
        reviewer_status: "pending_second_approval",
        rule_applied: "PRICE_CHECK",
      },
    ]);
    expect(csv).toContain("id,category,classification_type");
    expect(csv).toContain("'=EVIL()");
    expect(csv).toContain("pending_second_approval");
  });
});
