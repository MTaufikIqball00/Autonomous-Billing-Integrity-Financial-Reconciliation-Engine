export interface SeverityBucket {
  severity: "critical" | "high" | "medium" | "low";
  count: number;
  pct: number;
}

export interface CategoryBucket {
  category: string;
  count: number;
  pct: number;
}

export interface ClassificationSummary {
  total: number;
  confirmed: number;
  potential: number;
  unresolved: number;
  confirmedPct: number;
  potentialPct: number;
  unresolvedPct: number;
}

export function computeSeverityBreakdown(findings: any[]): SeverityBucket[] {
  const counts: Record<SeverityBucket["severity"], number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  };
  for (const f of findings) {
    const sev = String(f?.severity || "").toLowerCase();
    if (sev === "critical" || sev === "high" || sev === "medium" || sev === "low") {
      counts[sev] += 1;
    }
  }
  const total = counts.critical + counts.high + counts.medium + counts.low;
  return (["critical", "high", "medium", "low"] as const).map((severity) => ({
    severity,
    count: counts[severity],
    pct: total > 0 ? Math.round((counts[severity] / total) * 100) : 0,
  }));
}

export function computeCategoryBreakdown(findings: any[], limit = 6): CategoryBucket[] {
  const map = new Map<string, number>();
  for (const f of findings) {
    const cat = String(f?.category || "UNCATEGORIZED");
    map.set(cat, (map.get(cat) ?? 0) + 1);
  }
  const total = findings.length;
  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([category, count]) => ({
      category,
      count,
      pct: total > 0 ? Math.round((count / total) * 100) : 0,
    }));
}

export function computeClassificationSummary(overview: any): ClassificationSummary {
  const confirmed = Number(overview?.findings?.confirmed ?? 0);
  const potential = Number(overview?.findings?.potential ?? 0);
  const unresolved = Number(overview?.findings?.unresolved ?? 0);
  const total = confirmed + potential + unresolved;
  return {
    total,
    confirmed,
    potential,
    unresolved,
    confirmedPct: total > 0 ? Math.round((confirmed / total) * 100) : 0,
    potentialPct: total > 0 ? Math.round((potential / total) * 100) : 0,
    unresolvedPct: total > 0 ? Math.round((unresolved / total) * 100) : 0,
  };
}
