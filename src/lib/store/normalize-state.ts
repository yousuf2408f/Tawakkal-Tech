import { INITIAL_STATE } from "./initial-state";
import type { AppState } from "./types";

/** Merge saved localStorage data with defaults so older saves never break. */
export function normalizeState(raw: Partial<AppState> | null | undefined): AppState {
  if (!raw || typeof raw !== "object") return { ...INITIAL_STATE };

  return {
    products: Array.isArray(raw.products) ? raw.products : [],
    customers: Array.isArray(raw.customers) ? raw.customers : [],
    suppliers: Array.isArray(raw.suppliers) ? raw.suppliers : [],
    sales: Array.isArray(raw.sales) ? raw.sales : [],
    purchases: Array.isArray(raw.purchases) ? raw.purchases : [],
    expenses: Array.isArray(raw.expenses) ? raw.expenses : [],
    warranties: Array.isArray(raw.warranties) ? raw.warranties : [],
    repairs: Array.isArray(raw.repairs) ? raw.repairs : [],
    cashBalance: typeof raw.cashBalance === "number" ? raw.cashBalance : 0,
    bankBalance: typeof raw.bankBalance === "number" ? raw.bankBalance : 0,
    cashTransactions: Array.isArray(raw.cashTransactions) ? raw.cashTransactions : [],
    bankTransactions: Array.isArray(raw.bankTransactions) ? raw.bankTransactions : [],
    auditLogs: Array.isArray(raw.auditLogs) ? raw.auditLogs : [],
    counters: {
      sale: raw.counters?.sale ?? 0,
      purchase: raw.counters?.purchase ?? 0,
    },
  };
}
