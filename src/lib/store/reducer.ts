import type { PaymentStatus, Product, Sale } from "@/types";
import type {
  AppState,
  NewProductInput,
  NewCustomerInput,
  NewSupplierInput,
  CreateSaleInput,
  CreatePurchaseInput,
  CreateExpenseInput,
  CashTransferInput,
  CashBankTx,
  AuditLog,
  CreateRepairInput,
} from "./types";
import { INITIAL_STATE } from "./initial-state";
import { normalizeState } from "./normalize-state";
import { isBankMethod, isCreditMethod } from "./accounting-engine";

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function now() {
  return new Date().toISOString();
}

function paymentStatus(total: number, paid: number): PaymentStatus {
  if (paid <= 0) return "UNPAID";
  if (paid >= total) return "PAID";
  return "PARTIAL";
}

function log(entity: string, action: string, details: string): AuditLog {
  return {
    id: uid(),
    user: "Admin",
    action,
    entity,
    details,
    createdAt: now(),
  };
}

function applyPayment(
  state: AppState,
  amount: number,
  method: CreateSaleInput["paymentMethod"],
  description: string
): Pick<AppState, "cashBalance" | "bankBalance" | "cashTransactions" | "bankTransactions"> {
  if (amount === 0 || isCreditMethod(method)) {
    return {
      cashBalance: state.cashBalance,
      bankBalance: state.bankBalance,
      cashTransactions: state.cashTransactions,
      bankTransactions: state.bankTransactions,
    };
  }

  if (isBankMethod(method)) {
    const balance = state.bankBalance + amount;
    const tx: CashBankTx = {
      id: uid(),
      type: amount > 0 ? "BANK_DEPOSIT" : "BANK_WITHDRAWAL",
      amount: Math.abs(amount),
      description,
      balance,
      createdAt: now(),
    };
    return {
      cashBalance: state.cashBalance,
      bankBalance: balance,
      cashTransactions: state.cashTransactions,
      bankTransactions: [tx, ...state.bankTransactions],
    };
  }

  const balance = state.cashBalance + amount;
  const tx: CashBankTx = {
    id: uid(),
    type: amount > 0 ? "CASH_IN" : "CASH_OUT",
    amount: Math.abs(amount),
    description,
    balance,
    createdAt: now(),
  };
  return {
    cashBalance: balance,
    bankBalance: state.bankBalance,
    cashTransactions: [tx, ...state.cashTransactions],
    bankTransactions: state.bankTransactions,
  };
}

export type AppAction =
  | { type: "RESET" }
  | { type: "HYDRATE"; payload: AppState }
  | { type: "ADD_PRODUCT"; payload: NewProductInput }
  | { type: "UPDATE_PRODUCT"; payload: { id: string; updates: Partial<Product> } }
  | { type: "DELETE_PRODUCT"; payload: { id: string } }
  | { type: "ADD_CUSTOMER"; payload: NewCustomerInput }
  | { type: "ADD_SUPPLIER"; payload: NewSupplierInput & { id?: string } }
  | { type: "CREATE_SALE"; payload: CreateSaleInput }
  | { type: "UPDATE_SALE"; payload: { id: string; updates: Partial<Sale> } }
  | { type: "DELETE_SALE"; payload: { id: string } }
  | { type: "CREATE_PURCHASE"; payload: CreatePurchaseInput }
  | { type: "ADD_EXPENSE"; payload: CreateExpenseInput }
  | { type: "CASH_TRANSFER"; payload: CashTransferInput }
  | { type: "RECORD_CUSTOMER_PAYMENT"; payload: { customerId: string; amount: number; method: CreateSaleInput["paymentMethod"] } }
  | { type: "RECORD_SUPPLIER_PAYMENT"; payload: { supplierId: string; amount: number; method: CreateSaleInput["paymentMethod"] } }
  | { type: "ADD_REPAIR"; payload: CreateRepairInput };

export function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case "RESET":
      return { ...INITIAL_STATE };

    case "HYDRATE":
      return normalizeState(action.payload);

    case "ADD_PRODUCT": {
      const product = {
        ...action.payload,
        id: uid(),
        createdAt: now().split("T")[0],
      };
      return {
        ...state,
        products: [...state.products, product],
        auditLogs: [log("Product", "CREATE", `Added ${product.brand} ${product.model}`), ...state.auditLogs],
      };
    }

    case "UPDATE_PRODUCT": {
      const product = state.products.find((p) => p.id === action.payload.id);
      if (!product) throw new Error("Product not found");
      const updates = action.payload.updates;
      if (updates.quantity !== undefined && updates.quantity < 0) {
        throw new Error("Quantity cannot be negative");
      }
      const nextProduct = { ...product, ...updates };
      return {
        ...state,
        products: state.products.map((p) => (p.id === action.payload.id ? nextProduct : p)),
        auditLogs: [log("Product", "UPDATE", `Updated ${nextProduct.brand} ${nextProduct.model}`), ...state.auditLogs],
      };
    }

    case "DELETE_PRODUCT": {
      const product = state.products.find((p) => p.id === action.payload.id);
      if (!product) throw new Error("Product not found");
      return {
        ...state,
        products: state.products.filter((p) => p.id !== action.payload.id),
        auditLogs: [log("Product", "DELETE", `Deleted ${product.brand} ${product.model}`), ...state.auditLogs],
      };
    }

    case "ADD_CUSTOMER": {
      const customer = {
        ...action.payload,
        id: uid(),
        totalPurchases: 0,
        outstandingBalance: 0,
        createdAt: now().split("T")[0],
      };
      return {
        ...state,
        customers: [...state.customers, customer],
        auditLogs: [log("Customer", "CREATE", `Added customer ${customer.name}`), ...state.auditLogs],
      };
    }

    case "ADD_SUPPLIER": {
      const id = (action.payload as NewSupplierInput & { id?: string }).id ?? uid();
      const supplier = {
        ...action.payload,
        id,
        outstandingBalance: 0,
        createdAt: now().split("T")[0],
      };
      return {
        ...state,
        suppliers: [...state.suppliers, supplier],
        auditLogs: [log("Supplier", "CREATE", `Added supplier ${supplier.name}`), ...state.auditLogs],
      };
    }

    case "CREATE_SALE": {
      const input = action.payload;
      if (!input.items.length) throw new Error("Add at least one product to the sale");

      let products = state.products;
      const saleItems: AppState["sales"][0]["items"] = [];
      let subtotal = 0;

      for (const item of input.items) {
        const product = products.find((p) => p.id === item.productId);
        if (!product) throw new Error("Selected product no longer exists in inventory");
        if (item.quantity <= 0) throw new Error("Quantity must be at least 1");
        if (product.quantity < item.quantity) {
          throw new Error(`Insufficient stock for ${product.brand} ${product.model} (only ${product.quantity} left)`);
        }

        products = products.map((p) =>
          p.id === item.productId
            ? { ...p, quantity: p.quantity - item.quantity }
            : p
        );

        const unitPrice = item.unitPrice ?? product.sellingPrice;
        const lineDiscount = item.discount ?? 0;
        const lineTotal = unitPrice * item.quantity - lineDiscount;
        subtotal += lineTotal;
        saleItems.push({
          productId: product.id,
          name: `${product.brand} ${product.model}`,
          quantity: item.quantity,
          price: unitPrice,
        });
      }

      const discount = input.discount ?? 0;
      const tax = input.tax ?? 0;
      const total = Math.max(0, subtotal - discount + tax);
      const paidAmount = isCreditMethod(input.paymentMethod)
        ? 0
        : Math.min(Math.max(0, input.paidAmount), total);
      const dueAmount = total - paidAmount;
      const saleNum = (state.counters?.sale ?? 0) + 1;
      const invoiceNumber = `INV-${String(saleNum).padStart(5, "0")}`;

      let customers = [...state.customers];
      const customerName = input.customerName.trim() || "Walk-in Customer";
      const customerPhone = input.customerPhone.trim() || "0000000000";

      if (input.customerId) {
        customers = customers.map((c) =>
          c.id === input.customerId
            ? {
                ...c,
                totalPurchases: c.totalPurchases + total,
                outstandingBalance: c.outstandingBalance + dueAmount,
              }
            : c
        );
      } else if (dueAmount > 0) {
        const existing = customers.find((c) => c.phone === customerPhone);
        if (existing) {
          customers = customers.map((c) =>
            c.id === existing.id
              ? {
                  ...c,
                  totalPurchases: c.totalPurchases + total,
                  outstandingBalance: c.outstandingBalance + dueAmount,
                }
              : c
          );
        } else {
          customers.push({
            id: uid(),
            name: customerName,
            phone: customerPhone,
            totalPurchases: total,
            outstandingBalance: dueAmount,
            createdAt: now().split("T")[0],
          });
        }
      }

      const payment = applyPayment(
        state,
        paidAmount,
        input.paymentMethod,
        `Sale ${invoiceNumber}`
      );

      const sale = {
        id: uid(),
        invoiceNumber,
        customerName,
        customerPhone,
        items: saleItems,
        subtotal,
        discount,
        tax,
        total,
        paidAmount,
        dueAmount,
        paymentMethod: input.paymentMethod,
        paymentStatus: paymentStatus(total, paidAmount),
        createdAt: now(),
      };

      return {
        ...state,
        ...payment,
        products,
        customers,
        sales: [sale, ...state.sales],
        counters: { ...state.counters, sale: saleNum },
        auditLogs: [log("Sale", "CREATE", `Created ${invoiceNumber}`), ...state.auditLogs],
      };
    }

    case "UPDATE_SALE": {
      const sale = state.sales.find((item) => item.id === action.payload.id);
      if (!sale) throw new Error("Sale not found");
      const updates = action.payload.updates;
      const nextSale = {
        ...sale,
        ...updates,
        paymentStatus:
          updates.paymentStatus ??
          (updates.paidAmount !== undefined || updates.total !== undefined || updates.dueAmount !== undefined
            ? paymentStatus(
                updates.total ?? sale.total,
                updates.paidAmount ?? sale.paidAmount
              )
            : sale.paymentStatus),
      };
      return {
        ...state,
        sales: state.sales.map((item) => (item.id === action.payload.id ? nextSale : item)),
        auditLogs: [log("Sale", "UPDATE", `Updated ${nextSale.invoiceNumber}`), ...state.auditLogs],
      };
    }

    case "DELETE_SALE": {
      const sale = state.sales.find((item) => item.id === action.payload.id);
      if (!sale) throw new Error("Sale not found");
      return {
        ...state,
        sales: state.sales.filter((item) => item.id !== action.payload.id),
        auditLogs: [log("Sale", "DELETE", `Deleted ${sale.invoiceNumber}`), ...state.auditLogs],
      };
    }

    case "CREATE_PURCHASE": {
      const input = action.payload;
      if (!input.items.length) throw new Error("Add at least one item to the purchase");

      const supplier = state.suppliers.find((s) => s.id === input.supplierId);
      if (!supplier) throw new Error("Supplier not found — add a supplier first");

      let products = state.products;
      const purchaseItems: AppState["purchases"][0]["items"] = [];
      let subtotal = 0;

      for (const item of input.items) {
        if (!item.name?.trim() && !item.brand) throw new Error("Each item needs a product name");
        if (item.quantity <= 0) throw new Error("Quantity must be at least 1");
        if (item.unitPrice < 0) throw new Error("Unit price cannot be negative");

        const lineTotal = item.unitPrice * item.quantity;
        subtotal += lineTotal;
        const itemName = item.name?.trim() || `${item.brand} ${item.model}`;
        purchaseItems.push({
          name: itemName,
          quantity: item.quantity,
          price: item.unitPrice,
          imei: item.imei,
        });

        if (item.productId) {
          const target = products.find((p) => p.id === item.productId);
          if (!target) throw new Error(`Product not found for restock: ${itemName}`);
          products = products.map((p) =>
            p.id === item.productId
              ? {
                  ...p,
                  quantity: p.quantity + item.quantity,
                  purchasePrice: item.unitPrice,
                  sellingPrice: item.sellingPrice ?? p.sellingPrice,
                }
              : p
          );
        } else if (item.brand && item.model) {
          const existing = products.find(
            (p) =>
              p.brand === item.brand &&
              p.model === item.model &&
              (!item.imei || !p.imei || p.imei === item.imei)
          );
          if (existing) {
            products = products.map((p) =>
              p.id === existing.id
                ? {
                    ...p,
                    quantity: p.quantity + item.quantity,
                    purchasePrice: item.unitPrice,
                    sellingPrice: item.sellingPrice ?? p.sellingPrice,
                    supplier: supplier.name,
                  }
                : p
            );
          } else {
            products = [
              ...products,
              {
                id: uid(),
                brand: item.brand,
                model: item.model,
                condition: "BRAND_NEW",
                purchasePrice: item.unitPrice,
                sellingPrice: item.sellingPrice ?? item.unitPrice * 1.15,
                quantity: item.quantity,
                lowStockThreshold: 2,
                images: [],
                accessories: [],
                imei: item.imei,
                supplier: supplier.name,
                createdAt: now().split("T")[0],
              },
            ];
          }
        }
      }

      const tax = input.tax ?? 0;
      const total = subtotal + tax;
      const paidAmount = isCreditMethod(input.paymentMethod)
        ? 0
        : Math.min(Math.max(0, input.paidAmount), total);
      const dueAmount = total - paidAmount;
      const purNum = (state.counters?.purchase ?? 0) + 1;
      const invoiceNumber = `PUR-${String(purNum).padStart(5, "0")}`;

      const suppliers = state.suppliers.map((s) =>
        s.id === input.supplierId
          ? { ...s, outstandingBalance: s.outstandingBalance + dueAmount }
          : s
      );

      const payment = applyPayment(
        state,
        -paidAmount,
        input.paymentMethod,
        `Purchase ${invoiceNumber}`
      );

      const purchase = {
        id: uid(),
        invoiceNumber,
        supplierName: supplier.name,
        items: purchaseItems,
        subtotal,
        tax,
        total,
        paidAmount,
        dueAmount,
        paymentStatus: paymentStatus(total, paidAmount),
        createdAt: now(),
      };

      return {
        ...state,
        ...payment,
        products,
        suppliers,
        purchases: [purchase, ...state.purchases],
        counters: { ...state.counters, purchase: purNum },
        auditLogs: [log("Purchase", "CREATE", `Created ${invoiceNumber}`), ...state.auditLogs],
      };
    }

    case "ADD_EXPENSE": {
      const input = action.payload;
      const payment = applyPayment(
        state,
        -input.amount,
        input.paymentMethod,
        input.description
      );
      const expense = {
        id: uid(),
        category: input.category,
        amount: input.amount,
        description: input.description,
        paymentMethod: input.paymentMethod,
        date: input.date ?? now().split("T")[0],
      };
      return {
        ...state,
        ...payment,
        expenses: [expense, ...state.expenses],
        auditLogs: [log("Expense", "CREATE", input.description), ...state.auditLogs],
      };
    }

    case "CASH_TRANSFER": {
      const { type, amount, description } = action.payload;
      if (amount <= 0) throw new Error("Amount must be positive");

      if (type === "CASH_IN") {
        const p = applyPayment(state, amount, "CASH", description);
        return { ...state, ...p, auditLogs: [log("Cash", type, description), ...state.auditLogs] };
      }
      if (type === "CASH_OUT") {
        if (state.cashBalance < amount) throw new Error("Insufficient cash");
        const p = applyPayment(state, -amount, "CASH", description);
        return { ...state, ...p, auditLogs: [log("Cash", type, description), ...state.auditLogs] };
      }
      if (type === "BANK_DEPOSIT") {
        if (state.cashBalance < amount) throw new Error("Insufficient cash for deposit");
        const cashOut = applyPayment(state, -amount, "CASH", `Deposit: ${description}`);
        const interim = { ...state, ...cashOut };
        const bankIn = applyPayment(interim, amount, "BANK", description);
        return { ...state, ...cashOut, ...bankIn, auditLogs: [log("Bank", type, description), ...state.auditLogs] };
      }
      if (type === "BANK_WITHDRAWAL") {
        if (state.bankBalance < amount) throw new Error("Insufficient bank balance");
        const bankOut = applyPayment(state, -amount, "BANK", description);
        const interim = { ...state, ...bankOut };
        const cashIn = applyPayment(interim, amount, "CASH", `Withdrawal: ${description}`);
        return { ...state, ...bankOut, ...cashIn, auditLogs: [log("Bank", type, description), ...state.auditLogs] };
      }
      if (type === "TRANSFER") {
        if (state.cashBalance < amount) throw new Error("Insufficient cash");
        const p = applyPayment(state, -amount, "CASH", description);
        return { ...state, ...p, auditLogs: [log("Transfer", type, description), ...state.auditLogs] };
      }
      return state;
    }

    case "RECORD_CUSTOMER_PAYMENT": {
      const { customerId, amount, method } = action.payload;
      const customer = state.customers.find((c) => c.id === customerId);
      if (!customer) throw new Error("Customer not found");
      const pay = Math.min(amount, customer.outstandingBalance);
      const customers = state.customers.map((c) =>
        c.id === customerId
          ? { ...c, outstandingBalance: c.outstandingBalance - pay }
          : c
      );
      const payment = applyPayment(state, pay, method, `Payment from ${customer.name}`);
      return {
        ...state,
        ...payment,
        customers,
        auditLogs: [log("Customer", "PAYMENT", `Received ${pay} from ${customer.name}`), ...state.auditLogs],
      };
    }

    case "RECORD_SUPPLIER_PAYMENT": {
      const { supplierId, amount, method } = action.payload;
      const supplier = state.suppliers.find((s) => s.id === supplierId);
      if (!supplier) throw new Error("Supplier not found");
      const pay = Math.min(amount, supplier.outstandingBalance);
      const suppliers = state.suppliers.map((s) =>
        s.id === supplierId
          ? { ...s, outstandingBalance: s.outstandingBalance - pay }
          : s
      );
      const payment = applyPayment(state, -pay, method, `Payment to ${supplier.name}`);
      return {
        ...state,
        ...payment,
        suppliers,
        auditLogs: [log("Supplier", "PAYMENT", `Paid ${pay} to ${supplier.name}`), ...state.auditLogs],
      };
    }

    case "ADD_REPAIR": {
      const input = action.payload;
      const repair = {
        id: uid(),
        customerName: input.customerName,
        device: input.device,
        imei: input.imei,
        issue: input.issue,
        technician: input.technician,
        repairCost: input.repairCost,
        partsUsed: input.partsUsed ?? [],
        status: "PENDING" as const,
        createdAt: now(),
      };
      const payment =
        input.repairCost > 0
          ? applyPayment(state, input.repairCost, "CASH", `Repair — ${input.customerName}`)
          : {
              cashBalance: state.cashBalance,
              bankBalance: state.bankBalance,
              cashTransactions: state.cashTransactions,
              bankTransactions: state.bankTransactions,
            };
      return {
        ...state,
        ...payment,
        repairs: [repair, ...state.repairs],
        auditLogs: [log("Repair", "CREATE", `New repair for ${input.customerName}`), ...state.auditLogs],
      };
    }

    default:
      return state;
  }
}
