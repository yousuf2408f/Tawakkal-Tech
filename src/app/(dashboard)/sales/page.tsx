"use client";

import { useState } from "react";
import {
  Plus,
  FileText,
  MessageCircle,
  Mail,
  Printer,
  RotateCcw,
  Pencil,
  Trash2,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { PageShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SearchField } from "@/components/ui/search-field";
import { SummaryCard } from "@/components/ui/summary-card";
import { useAppStore } from "@/lib/store/app-store";
import { NewSaleDialog } from "@/components/forms/new-sale-dialog";
import { exportToPDF } from "@/lib/export";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import { PAYMENT_METHODS } from "@/lib/constants";
import type { Sale } from "@/types";

const paymentLabels = Object.fromEntries(
  PAYMENT_METHODS.map((p) => [p.value, p.label])
);

const statusVariant = {
  PAID: "success" as const,
  PARTIAL: "warning" as const,
  UNPAID: "danger" as const,
  OVERDUE: "danger" as const,
};

export default function SalesPage() {
  const { state, stats, updateSale, deleteSale } = useAppStore();
  const sales = state.sales;
  const [search, setSearch] = useState("");
  const [saleOpen, setSaleOpen] = useState(false);
  const [editSale, setEditSale] = useState<Sale | null>(null);
  const [editSaleForm, setEditSaleForm] = useState({
    customerName: "",
    customerPhone: "",
    paidAmount: "",
    paymentStatus: "PAID" as Sale["paymentStatus"],
  });

  const filtered = sales.filter(
    (s) =>
      !search ||
      s.invoiceNumber.toLowerCase().includes(search.toLowerCase()) ||
      s.customerName.toLowerCase().includes(search.toLowerCase()) ||
      s.customerPhone.includes(search)
  );

  const openEditSale = (sale: Sale) => {
    setEditSale(sale);
    setEditSaleForm({
      customerName: sale.customerName,
      customerPhone: sale.customerPhone,
      paidAmount: String(sale.paidAmount),
      paymentStatus: sale.paymentStatus,
    });
  };

  const saveEditSale = () => {
    if (!editSale) return;
    const paidAmount = Math.min(Math.max(0, Number(editSaleForm.paidAmount) || 0), editSale.total);
    const dueAmount = Math.max(0, editSale.total - paidAmount);
    const paymentStatus =
      paidAmount <= 0 ? "UNPAID" : paidAmount >= editSale.total ? "PAID" : "PARTIAL";
    updateSale(editSale.id, {
      customerName: editSaleForm.customerName.trim() || editSale.customerName,
      customerPhone: editSaleForm.customerPhone.trim() || editSale.customerPhone,
      paidAmount,
      dueAmount,
      paymentStatus,
    });
    setEditSale(null);
  };

  const deleteSelectedSale = (sale: Sale) => {
    if (!window.confirm(`Delete invoice ${sale.invoiceNumber}?`)) return;
    deleteSale(sale.id);
  };

  const columns = [
    {
      key: "invoice",
      header: "Invoice",
      mobilePrimary: true,
      cell: (s: Sale) => (
        <div>
          <p className="font-medium">{s.invoiceNumber}</p>
          <p className="text-xs text-zinc-500">{formatDateTime(s.createdAt)}</p>
        </div>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      cell: (s: Sale) => (
        <div className="min-w-0">
          <p className="font-medium">{s.customerName}</p>
          <p className="text-xs text-zinc-500">{s.customerPhone}</p>
        </div>
      ),
    },
    {
      key: "items",
      header: "Items",
      hideOnMobile: true,
      cell: (s: Sale) => (
        <span className="line-clamp-2 text-sm">
          {s.items.map((i) => i.name).join(", ")}
        </span>
      ),
    },
    {
      key: "total",
      header: "Total",
      cell: (s: Sale) => (
        <span className="font-semibold">{formatCurrency(s.total)}</span>
      ),
    },
    {
      key: "paid",
      header: "Paid / Due",
      cell: (s: Sale) => (
        <div className="text-sm">
          <p className="text-emerald-600">{formatCurrency(s.paidAmount)}</p>
          {s.dueAmount > 0 && (
            <p className="text-red-500">{formatCurrency(s.dueAmount)} due</p>
          )}
        </div>
      ),
    },
    {
      key: "payment",
      header: "Payment",
      cell: (s: Sale) => (
        <div className="flex flex-wrap justify-end gap-1 lap:justify-start">
          <Badge variant="secondary">{paymentLabels[s.paymentMethod]}</Badge>
          <Badge variant={statusVariant[s.paymentStatus]}>
            {s.paymentStatus}
          </Badge>
        </div>
      ),
    },
    {
      key: "actions",
      header: "",
      cell: (s: Sale) => (
        <div className="flex flex-wrap justify-end gap-0.5">
          <Button variant="ghost" size="icon" className="h-9 w-9" title="Print" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="h-9 w-9" title="PDF" onClick={() => exportToPDF([{
            Invoice: s.invoiceNumber, Customer: s.customerName, Total: s.total, Paid: s.paidAmount, Due: s.dueAmount,
          }], s.invoiceNumber)}>
            <FileText className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9"
            title="WhatsApp"
            onClick={() => window.open(`https://wa.me/${s.customerPhone.replace(/\D/g, "")}?text=Invoice ${s.invoiceNumber} - Total: ${s.total}`, "_blank")}
          >
            <MessageCircle className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 lap:inline-flex"
            title="Email"
            onClick={() => window.open(`mailto:?subject=Invoice ${s.invoiceNumber}&body=Total: ${s.total}`, "_blank")}
          >
            <Mail className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="h-9 w-9" title="Edit sale" onClick={() => openEditSale(s)}>
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="h-9 w-9" title="Delete sale" onClick={() => deleteSelectedSale(s)}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <PageShell>
      <PageHeader
        title="Sales"
        description="Create invoices, manage payments, and track customer sales."
      >
        <Button variant="outline" size="sm" className="flex-1 tab:flex-none">
          <RotateCcw className="h-4 w-4" />
          Returns
        </Button>
        <Button size="sm" className="w-full tab:w-auto" onClick={() => setSaleOpen(true)}>
          <Plus className="h-4 w-4" />
          New Sale
        </Button>
      </PageHeader>

      <div className="summary-grid">
        <SummaryCard title="Today's Sales" value={formatCurrency(stats.todaySales)} />
        <SummaryCard
          title="Pending Payments"
          value={formatCurrency(state.sales.reduce((s, x) => s + x.dueAmount, 0))}
          valueClassName="text-amber-600"
        />
        <SummaryCard title="Total Invoices" value={sales.length} />
      </div>

      <SearchField
        value={search}
        onChange={setSearch}
        placeholder="Search invoice, customer..."
      />

      <DataTable data={filtered} columns={columns} />
      <NewSaleDialog open={saleOpen} onOpenChange={setSaleOpen} />

      <Dialog open={Boolean(editSale)} onOpenChange={(open) => !open && setEditSale(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Sale</DialogTitle>
            <DialogDescription>Adjust customer details and payment status for this sale.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid gap-3 tab:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Customer Name</label>
                <Input value={editSaleForm.customerName} onChange={(e) => setEditSaleForm({ ...editSaleForm, customerName: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Customer Phone</label>
                <Input value={editSaleForm.customerPhone} onChange={(e) => setEditSaleForm({ ...editSaleForm, customerPhone: e.target.value })} />
              </div>
            </div>
            <div className="grid gap-3 tab:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Paid Amount</label>
                <Input type="number" min="0" value={editSaleForm.paidAmount} onChange={(e) => setEditSaleForm({ ...editSaleForm, paidAmount: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Payment Status</label>
                <select
                  value={editSaleForm.paymentStatus}
                  onChange={(e) => setEditSaleForm({ ...editSaleForm, paymentStatus: e.target.value as Sale["paymentStatus"] })}
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                >
                  <option value="PAID">PAID</option>
                  <option value="PARTIAL">PARTIAL</option>
                  <option value="UNPAID">UNPAID</option>
                </select>
              </div>
            </div>
            <Button className="w-full" onClick={saveEditSale}>Save Changes</Button>
          </div>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
}
