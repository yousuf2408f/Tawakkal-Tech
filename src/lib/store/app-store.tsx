"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
} from "react";
import { INITIAL_STATE } from "./initial-state";
import { normalizeState } from "./normalize-state";
import { appReducer, type AppAction } from "./reducer";
import type { AppState } from "./types";
import type {
  NewProductInput,
  NewCustomerInput,
  NewSupplierInput,
  CreateSaleInput,
  CreatePurchaseInput,
  CreateExpenseInput,
  CashTransferInput,
  CreateRepairInput,
} from "./types";
import {
  getDashboardStats,
  getChartOfAccounts,
  getMonthlyChartData,
  getTopSellingPhones,
  getRecentTransactions,
  getNotifications,
} from "./accounting-engine";

const STORAGE_KEY = "tawakkal-tech-store-v2";

interface AppContextValue {
  state: AppState;
  dispatch: React.Dispatch<AppAction>;
  addProduct: (input: NewProductInput) => boolean;
  updateProduct: (id: string, updates: Partial<import("@/types").Product>) => boolean;
  deleteProduct: (id: string) => boolean;
  addCustomer: (input: NewCustomerInput) => boolean;
  addSupplier: (input: NewSupplierInput) => string | null;
  createSale: (input: CreateSaleInput) => boolean;
  updateSale: (id: string, updates: Partial<import("@/types").Sale>) => boolean;
  deleteSale: (id: string) => boolean;
  createPurchase: (input: CreatePurchaseInput) => boolean;
  addExpense: (input: CreateExpenseInput) => boolean;
  cashTransfer: (input: CashTransferInput) => boolean;
  recordCustomerPayment: (customerId: string, amount: number, method: CreateSaleInput["paymentMethod"]) => boolean;
  recordSupplierPayment: (supplierId: string, amount: number, method: CreateSaleInput["paymentMethod"]) => boolean;
  addRepair: (input: CreateRepairInput) => boolean;
  resetStore: () => void;
  stats: ReturnType<typeof getDashboardStats>;
  chartOfAccounts: ReturnType<typeof getChartOfAccounts>;
  monthlyChartData: ReturnType<typeof getMonthlyChartData>;
  topSellingPhones: ReturnType<typeof getTopSellingPhones>;
  recentTransactions: ReturnType<typeof getRecentTransactions>;
  notifications: ReturnType<typeof getNotifications>;
  error: string | null;
  clearError: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadState(): AppState {
  if (typeof window === "undefined") return INITIAL_STATE;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return normalizeState(JSON.parse(raw) as Partial<AppState>);
  } catch {
    /* ignore */
  }
  return INITIAL_STATE;
}

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [state, dispatch] = useReducer(appReducer, INITIAL_STATE);

  useEffect(() => {
    dispatch({ type: "HYDRATE", payload: loadState() });
    queueMicrotask(() => setHydrated(true));
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state, hydrated]);

  const run = useCallback((action: AppAction): boolean => {
    try {
      dispatch(action);
      setError(null);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      return false;
    }
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      dispatch,
      addProduct: (input) => run({ type: "ADD_PRODUCT", payload: input }),
      updateProduct: (id, updates) => run({ type: "UPDATE_PRODUCT", payload: { id, updates } }),
      deleteProduct: (id) => run({ type: "DELETE_PRODUCT", payload: { id } }),
      addCustomer: (input) => run({ type: "ADD_CUSTOMER", payload: input }),
      addSupplier: (input) => {
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
        const ok = run({ type: "ADD_SUPPLIER", payload: { ...input, id } });
        return ok ? id : null;
      },
      createSale: (input) => run({ type: "CREATE_SALE", payload: input }),
      updateSale: (id, updates) => run({ type: "UPDATE_SALE", payload: { id, updates } }),
      deleteSale: (id) => run({ type: "DELETE_SALE", payload: { id } }),
      createPurchase: (input) => run({ type: "CREATE_PURCHASE", payload: input }),
      addExpense: (input) => run({ type: "ADD_EXPENSE", payload: input }),
      cashTransfer: (input) => run({ type: "CASH_TRANSFER", payload: input }),
      recordCustomerPayment: (customerId, amount, method) =>
        run({ type: "RECORD_CUSTOMER_PAYMENT", payload: { customerId, amount, method } }),
      recordSupplierPayment: (supplierId, amount, method) =>
        run({ type: "RECORD_SUPPLIER_PAYMENT", payload: { supplierId, amount, method } }),
      addRepair: (input) => run({ type: "ADD_REPAIR", payload: input }),
      resetStore: () => {
        localStorage.removeItem(STORAGE_KEY);
        dispatch({ type: "RESET" });
      },
      stats: getDashboardStats(state),
      chartOfAccounts: getChartOfAccounts(state),
      monthlyChartData: getMonthlyChartData(state),
      topSellingPhones: getTopSellingPhones(state),
      recentTransactions: getRecentTransactions(state),
      notifications: getNotifications(state),
      error,
      clearError: () => setError(null),
    }),
    [state, run, error]
  );

  if (!hydrated) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
      </div>
    );
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppStore() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppStore must be used within AppStoreProvider");
  return ctx;
}
