"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  Plus,
  Filter,
  Download,
  Upload,
  QrCode,
  ShoppingCart,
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
import { useAppStore } from "@/lib/store/app-store";
import { AddProductDialog } from "@/components/forms/add-product-dialog";
import { NewSaleDialog } from "@/components/forms/new-sale-dialog";
import { exportToCSV } from "@/lib/export";
import { formatCurrency } from "@/lib/utils";
import { PRODUCT_CONDITIONS } from "@/lib/constants";
import type { Product } from "@/types";

const conditionLabels = Object.fromEntries(
  PRODUCT_CONDITIONS.map((c) => [c.value, c.label])
);

export default function InventoryPage() {
  const { state, updateProduct, deleteProduct } = useAppStore();
  const products = state.products;
  const [search, setSearch] = useState("");
  const [filterCondition, setFilterCondition] = useState<string>("all");
  const [addOpen, setAddOpen] = useState(false);
  const [saleOpen, setSaleOpen] = useState(false);
  const [sellProductId, setSellProductId] = useState<string | undefined>();
  const [editProduct, setEditProduct] = useState<Product | null>(null);
  const [editForm, setEditForm] = useState({
    brand: "",
    model: "",
    purchasePrice: "",
    sellingPrice: "",
    quantity: "",
    storage: "",
  });

  const filtered = products.filter((p) => {
    const matchesSearch =
      !search ||
      p.brand.toLowerCase().includes(search.toLowerCase()) ||
      p.model.toLowerCase().includes(search.toLowerCase()) ||
      p.imei?.includes(search) ||
      p.barcode?.toLowerCase().includes(search.toLowerCase());
    const matchesCondition =
      filterCondition === "all" || p.condition === filterCondition;
    return matchesSearch && matchesCondition;
  });

  const openEditProduct = (product: Product) => {
    setEditProduct(product);
    setEditForm({
      brand: product.brand,
      model: product.model,
      purchasePrice: String(product.purchasePrice),
      sellingPrice: String(product.sellingPrice),
      quantity: String(product.quantity),
      storage: product.storage ?? "",
    });
  };

  const saveEditProduct = () => {
    if (!editProduct) return;
    updateProduct(editProduct.id, {
      brand: editForm.brand.trim() || editProduct.brand,
      model: editForm.model.trim() || editProduct.model,
      purchasePrice: Number(editForm.purchasePrice) || editProduct.purchasePrice,
      sellingPrice: Number(editForm.sellingPrice) || editProduct.sellingPrice,
      quantity: Number(editForm.quantity) || editProduct.quantity,
      storage: editForm.storage.trim() || undefined,
    });
    setEditProduct(null);
  };

  const deleteSelectedProduct = (product: Product) => {
    if (!window.confirm(`Delete ${product.brand} ${product.model} from inventory?`)) return;
    deleteProduct(product.id);
  };

  const columns = [
    {
      key: "product",
      header: "Product",
      mobilePrimary: true,
      cell: (p: Product) => (
        <div className="min-w-0">
          <p className="font-medium">{p.brand} {p.model}</p>
          <p className="text-xs text-zinc-500">
            {p.storage} {p.ram && `• ${p.ram}`} • {p.color}
          </p>
        </div>
      ),
    },
    {
      key: "imei",
      header: "IMEI / Barcode",
      cell: (p: Product) => (
        <div className="font-mono text-xs">
          <p className="break-all">{p.imei || "—"}</p>
          <p className="text-zinc-500">{p.barcode}</p>
        </div>
      ),
    },
    {
      key: "condition",
      header: "Condition",
      cell: (p: Product) => (
        <Badge
          variant={
            p.condition === "BRAND_NEW"
              ? "success"
              : p.condition === "USED"
                ? "warning"
                : "info"
          }
        >
          {conditionLabels[p.condition]}
        </Badge>
      ),
    },
    {
      key: "prices",
      header: "Buy / Sell",
      cell: (p: Product) => (
        <div className="text-sm">
          <p className="text-zinc-500">{formatCurrency(p.purchasePrice)}</p>
          <p className="font-medium text-emerald-600">{formatCurrency(p.sellingPrice)}</p>
        </div>
      ),
    },
    {
      key: "qty",
      header: "Qty",
      cell: (p: Product) => (
        <span
          className={
            p.quantity <= p.lowStockThreshold
              ? "font-bold text-amber-600"
              : "font-medium"
          }
        >
          {p.quantity}
        </span>
      ),
    },
    {
      key: "supplier",
      header: "Supplier",
      hideOnMobile: true,
      cell: (p: Product) => (
        <span className="text-sm text-zinc-500">{p.supplier || "—"}</span>
      ),
    },
    {
      key: "actions",
      header: "",
      cell: (p: Product) => (
        <div className="flex flex-wrap justify-end gap-1">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setSellProductId(p.id);
              setSaleOpen(true);
            }}
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            Sell
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => openEditProduct(p)}
            title="Edit product"
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => deleteSelectedProduct(p)}
            title="Delete product"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
      className: "w-10",
    },
  ];

  return (
    <PageShell>
      <PageHeader
        title="Inventory"
        description="Manage your phone stock, IMEI tracking, and product details."
      >
        <Button variant="outline" size="sm" className="flex-1 tab:flex-none" disabled title="Coming soon">
          <Upload className="h-4 w-4" />
          <span className="hidden tab:inline">Import</span>
        </Button>
        <Button variant="outline" size="sm" className="flex-1 tab:flex-none" onClick={() => exportToCSV(products.map((p) => ({
          Brand: p.brand, Model: p.model, Qty: p.quantity, Buy: p.purchasePrice, Sell: p.sellingPrice,
        })), "Inventory")}>
          <Download className="h-4 w-4" />
          <span className="hidden tab:inline">Export</span>
        </Button>
        <Button size="sm" className="w-full tab:w-auto" onClick={() => setAddOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Product
        </Button>
      </PageHeader>

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-3 tab:flex-row tab:items-center"
      >
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder="Search brand, model, IMEI..."
          className="flex-1"
        />
        <div className="flex flex-wrap gap-2">
          <select
            value={filterCondition}
            onChange={(e) => setFilterCondition(e.target.value)}
            className="h-11 min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white/50 px-3 text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500/50 tab:h-10 tab:min-w-[160px] tab:flex-none dark:border-zinc-700 dark:bg-zinc-900/50"
          >
            <option value="all">All Conditions</option>
            {PRODUCT_CONDITIONS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
          <Button variant="outline" size="icon" aria-label="More filters">
            <Filter className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" aria-label="Scan QR">
            <QrCode className="h-4 w-4" />
          </Button>
        </div>
      </motion.div>

      <DataTable data={filtered} columns={columns} />

      <p className="text-center text-xs text-zinc-500 tab:text-sm">
        Showing {filtered.length} of {products.length} products
      </p>

      <AddProductDialog open={addOpen} onOpenChange={setAddOpen} />
      <NewSaleDialog
        open={saleOpen}
        onOpenChange={setSaleOpen}
        initialProductId={sellProductId}
      />

      <Dialog open={Boolean(editProduct)} onOpenChange={(open) => !open && setEditProduct(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Product</DialogTitle>
            <DialogDescription>Update the pricing, stock, and basic details for this product.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid gap-3 tab:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Brand</label>
                <Input value={editForm.brand} onChange={(e) => setEditForm({ ...editForm, brand: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Model</label>
                <Input value={editForm.model} onChange={(e) => setEditForm({ ...editForm, model: e.target.value })} />
              </div>
            </div>
            <div className="grid gap-3 tab:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Purchase Price</label>
                <Input type="number" min="0" value={editForm.purchasePrice} onChange={(e) => setEditForm({ ...editForm, purchasePrice: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Selling Price</label>
                <Input type="number" min="0" value={editForm.sellingPrice} onChange={(e) => setEditForm({ ...editForm, sellingPrice: e.target.value })} />
              </div>
            </div>
            <div className="grid gap-3 tab:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Quantity</label>
                <Input type="number" min="0" value={editForm.quantity} onChange={(e) => setEditForm({ ...editForm, quantity: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Storage</label>
                <Input value={editForm.storage} onChange={(e) => setEditForm({ ...editForm, storage: e.target.value })} />
              </div>
            </div>
            <Button className="w-full" onClick={saveEditProduct}>Save Changes</Button>
          </div>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
}
