"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useAppStore } from "@/lib/store/app-store";
import { PHONE_BRANDS, PRODUCT_CONDITIONS } from "@/lib/constants";
import type { ProductCondition } from "@/types";

interface AddProductDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AddProductDialog({ open, onOpenChange }: AddProductDialogProps) {
  const { addProduct, state } = useAppStore();
  const [brand, setBrand] = useState("Apple");
  const [model, setModel] = useState("");
  const [storage, setStorage] = useState("");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [condition, setCondition] = useState<ProductCondition>("BRAND_NEW");
  const [imei, setImei] = useState("");
  const [supplierId, setSupplierId] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const buy = parseFloat(purchasePrice) || 0;
    const sell = parseFloat(sellingPrice) || buy;
    const qty = parseInt(quantity, 10) || 0;
    const supplier = state.suppliers.find((s) => s.id === supplierId);

    const ok = addProduct({
      brand,
      model,
      storage: storage || undefined,
      condition,
      purchasePrice: buy,
      sellingPrice: sell,
      quantity: qty,
      lowStockThreshold: 2,
      images: [],
      accessories: [],
      imei: imei || undefined,
      supplier: supplier?.name,
      barcode: `TT-${Date.now().toString(36).toUpperCase()}`,
    });

    if (!ok) return;

    onOpenChange(false);
    setModel("");
    setPurchasePrice("");
    setSellingPrice("");
    setQuantity("1");
    setImei("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Product</DialogTitle>
          <DialogDescription>Add inventory. Stock value updates automatically.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Brand</label>
              <select
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-900"
              >
                {PHONE_BRANDS.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Model</label>
              <Input value={model} onChange={(e) => setModel(e.target.value)} required />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Purchase Price</label>
              <Input type="number" min="0" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Selling Price</label>
              <Input type="number" min="0" value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)} placeholder="Enter selling price" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Quantity</label>
              <Input type="number" min="0" value={quantity} onChange={(e) => setQuantity(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Storage</label>
              <Input value={storage} onChange={(e) => setStorage(e.target.value)} placeholder="256GB" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Condition</label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as ProductCondition)}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
              >
                {PRODUCT_CONDITIONS.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">IMEI (optional)</label>
            <Input value={imei} onChange={(e) => setImei(e.target.value)} />
          </div>
          {state.suppliers.length > 0 && (
            <div>
              <label className="mb-1 block text-xs font-medium">Supplier</label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-900"
              >
                <option value="">None</option>
                {state.suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          )}
          <Button type="submit" className="w-full">Add to Inventory</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
