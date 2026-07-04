import type {
  Product,
  Customer,
  Supplier,
  Sale,
  Purchase,
  Expense,
  Warranty,
  Repair,
  PaymentMethod,
} from "@/types";

export interface CashBankTx {
  id: string;
  type: string;
  amount: number;
  description: string;
  balance: number;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  user: string;
  action: string;
  entity: string;
  details: string;
  createdAt: string;
}

export interface SaleItemInput {
  productId: string;
  quantity: number;
  unitPrice?: number;
  discount?: number;
}

export interface PurchaseItemInput {
  productId?: string;
  name: string;
  quantity: number;
  unitPrice: number;
  imei?: string;
  brand?: string;
  model?: string;
  sellingPrice?: number;
}

export interface CreateSaleInput {
  customerId?: string;
  customerName: string;
  customerPhone: string;
  items: SaleItemInput[];
  discount?: number;
  tax?: number;
  paidAmount: number;
  paymentMethod: PaymentMethod;
}

export interface CreatePurchaseInput {
  supplierId: string;
  items: PurchaseItemInput[];
  tax?: number;
  paidAmount: number;
  paymentMethod: PaymentMethod;
}

export interface CreateExpenseInput {
  category: string;
  amount: number;
  description: string;
  paymentMethod: PaymentMethod;
  date?: string;
}

export interface CreateRepairInput {
  customerName: string;
  device: string;
  imei?: string;
  issue: string;
  technician?: string;
  repairCost: number;
  partsUsed?: string[];
}

export interface CashTransferInput {
  type: "CASH_IN" | "CASH_OUT" | "BANK_DEPOSIT" | "BANK_WITHDRAWAL" | "TRANSFER";
  amount: number;
  description: string;
}

export interface AppState {
  products: Product[];
  customers: Customer[];
  suppliers: Supplier[];
  sales: Sale[];
  purchases: Purchase[];
  expenses: Expense[];
  warranties: Warranty[];
  repairs: Repair[];
  cashBalance: number;
  bankBalance: number;
  cashTransactions: CashBankTx[];
  bankTransactions: CashBankTx[];
  auditLogs: AuditLog[];
  counters: { sale: number; purchase: number };
}

export type NewProductInput = Omit<Product, "id" | "createdAt">;
export type NewCustomerInput = Omit<Customer, "id" | "createdAt" | "totalPurchases" | "outstandingBalance">;
export type NewSupplierInput = Omit<Supplier, "id" | "createdAt" | "outstandingBalance">;
