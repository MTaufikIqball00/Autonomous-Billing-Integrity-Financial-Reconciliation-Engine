"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Search, ArrowRight, FileSearch, Receipt, Building2, CornerDownLeft, X } from "lucide-react";

export interface CommandNavItem {
  id: string;
  label: string;
}

export interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  navItems: CommandNavItem[];
  findings: any[];
  invoices: any[];
  vendors: any[];
  onSelectTab: (tabId: string) => void;
  onSelectFindingCategory: (category: string) => void;
  onOpenInvoice: (invoiceId: string) => void;
}

interface CommandResult {
  id: string;
  group: "Modules" | "Findings" | "Invoices" | "Vendors";
  title: string;
  subtitle: string;
  action: () => void;
}

export function CommandPalette({
  open,
  onClose,
  navItems,
  findings,
  invoices,
  vendors,
  onSelectTab,
  onSelectFindingCategory,
  onOpenInvoice,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const results = useMemo<CommandResult[]>(() => {
    const q = query.trim().toLowerCase();
    const out: CommandResult[] = [];

    for (const item of navItems) {
      if (!q || item.label.toLowerCase().includes(q) || item.id.toLowerCase().includes(q)) {
        out.push({
          id: `nav-${item.id}`,
          group: "Modules",
          title: item.label,
          subtitle: `Jump to ${item.label} workspace`,
          action: () => {
            onSelectTab(item.id);
            onClose();
          },
        });
      }
    }

    for (const f of findings.slice(0, 20)) {
      const text = `${f.category || ""} ${f.invoice_number || ""} ${f.vendor_name || ""} ${f.severity || ""}`.toLowerCase();
      if (!q || text.includes(q)) {
        out.push({
          id: `fnd-${f.id}`,
          group: "Findings",
          title: `${f.category} (${f.severity})`,
          subtitle: `${f.vendor_name || "Vendor"} • ${f.invoice_number || "Document-level"}`,
          action: () => {
            onSelectFindingCategory(f.category || "");
            onClose();
          },
        });
      }
    }

    for (const inv of invoices.slice(0, 15)) {
      const text = `${inv.invoice_number || ""} ${inv.vendor_name || ""} ${inv.currency || ""}`.toLowerCase();
      if (!q || text.includes(q)) {
        out.push({
          id: `inv-${inv.id}`,
          group: "Invoices",
          title: inv.invoice_number || inv.id,
          subtitle: `${inv.vendor_name || "Vendor"} • ${inv.currency || ""} ${inv.stated_total ?? ""}`,
          action: () => {
            onOpenInvoice(inv.id);
            onClose();
          },
        });
      }
    }

    for (const v of vendors.slice(0, 15)) {
      const text = `${v.legal_name || ""} ${v.vendor_code || ""}`.toLowerCase();
      if (q && text.includes(q)) {
        out.push({
          id: `vnd-${v.id}`,
          group: "Vendors",
          title: v.legal_name || v.vendor_code,
          subtitle: `Vendor Code: ${v.vendor_code || "—"}`,
          action: () => {
            onSelectTab("vendors");
            onClose();
          },
        });
      }
    }

    return out.slice(0, 12);
  }, [query, navItems, findings, invoices, vendors, onSelectTab, onSelectFindingCategory, onOpenInvoice, onClose]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIdx((i) => (results.length === 0 ? 0 : (i + 1) % results.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIdx((i) => (results.length === 0 ? 0 : (i - 1 + results.length) % results.length));
    } else if (e.key === "Enter" && results[selectedIdx]) {
      e.preventDefault();
      results[selectedIdx].action();
    }
  };

  const renderGroupIcon = (group: CommandResult["group"]) => {
    switch (group) {
      case "Findings":
        return <FileSearch className="h-3.5 w-3.5 text-rose-400 shrink-0" />;
      case "Invoices":
        return <Receipt className="h-3.5 w-3.5 text-emerald-400 shrink-0" />;
      case "Vendors":
        return <Building2 className="h-3.5 w-3.5 text-amber-400 shrink-0" />;
      default:
        return <ArrowRight className="h-3.5 w-3.5 text-indigo-400 shrink-0" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-20 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Global Command Search"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-slate-800 px-4 py-3">
          <Search className="h-4 w-4 text-indigo-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search modules, audit findings, invoices, or vendors..."
            aria-label="Command search input"
            className="w-full bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No matching modules or records found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <ul className="space-y-1">
              {results.map((r, idx) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={r.action}
                    onMouseEnter={() => setSelectedIdx(idx)}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition ${
                      idx === selectedIdx
                        ? "bg-indigo-600/20 text-indigo-100 ring-1 ring-indigo-500/40"
                        : "text-slate-300 hover:bg-slate-800/70"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {renderGroupIcon(r.group)}
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium">{r.title}</div>
                        <div className="truncate text-[11px] text-slate-400">{r.subtitle}</div>
                      </div>
                    </div>
                    <span className="shrink-0 rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                      {r.group}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 bg-slate-950/60 px-4 py-2 text-[11px] text-slate-400">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <CornerDownLeft className="h-3 w-3" /> Enter to open
            </span>
            <span>↑↓ Navigate</span>
          </div>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
}
