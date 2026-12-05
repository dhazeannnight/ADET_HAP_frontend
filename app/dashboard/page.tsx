"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getAccessToken, clearTokens, getUserRole, homeForRole } from "@/lib/auth";
import { CONFIG } from "@/lib/config";
import { DM_Sans, Plus_Jakarta_Sans } from "next/font/google";
import {
  Search,
  Plus,
  RefreshCw,
  LogOut,
  Eye,
  Pencil,
  Trash2,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Ruler,
  Palette,
  LayoutGrid,
  List,
  Package,
  Layers,
  ShoppingBag,
  Truck,
  Users,
  X,
  Image as ImageIcon,
  Tag,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ArrowRight,
  Filter,
  ChevronDown,
  Check,
  Film,
  Video,
  FolderKanban,
  Clock,
  Link2,
  PackagePlus,
  Upload,
} from "lucide-react";

const API_BASE =
  CONFIG.API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://adet-hap.onrender.com";

type TabKey =
  | "overview"
  | "categories"
  | "products"
  | "requests"
  | "orders"
  | "suppliers"
  | "employees";

/* ⚠️ staff restock requests (staff -> manager). Change these if your controller uses other paths:
   GET   /restock_request        all requests from every staff member
   PATCH /restock_request/:id    { status, manager_note }  (PUT is tried too) */
const RESTOCK_REQUEST_PATH = "/restock_request";
const REQ_STATUSES = ["Pending", "Approved", "Declined", "Ordered"] as const;
type ReqStatus = (typeof REQ_STATUSES)[number];
const REQ_STYLE: Record<ReqStatus, string> = {
  Pending: "bg-[#FEF3C7] text-[#92400E]",
  Approved: "bg-[#E3F3F0] text-[#1F7A6F]",
  Declined: "bg-[#FDE8E8] text-[#B42318]",
  Ordered: "bg-[#E0ECFF] text-[#1D4ED8]",
};

interface StaffRequest {
  request_id: number;
  variant_id: number;
  quantity_requested: number;
  note?: string | null;
  status?: string | null;
  manager_note?: string | null;
  created_at?: string | null;
  /* who sent it: the server may send an id, a name, or both */
  user_id?: number | string | null;
  staff_id?: number | string | null;
  requester_id?: number | string | null;
  requested_by?: number | string | null;
  staff_name?: string | null;
  requester_name?: string | null;
  requested_by_name?: string | null;
  employee_name?: string | null;
  username?: string | null;
  /* the manager who approved / declined it */
  handled_by?: number | string | null;
  approved_by?: number | string | null;
  manager_id?: number | string | null;
  handled_by_name?: string | null;
  approved_by_name?: string | null;
  manager_name?: string | null;
  handled_at?: string | null;
}

interface Timestamped {
  created_at?: string | null;
  createdAt?: string | null;
  updated_at?: string | null;
  updatedAt?: string | null;
}

interface UserAccount {
  id: number;
  username: string;
  role?: string | null;
}

interface Category extends Timestamped {
  category_id: number;
  category_name: string;
  category_description?: string | null;
  category_image?: string | null;
}

interface Product extends Timestamped {
  product_id: number;
  supplier_id?: number | null;
  category_id: number;
  product_name: string;
  product_brand?: string | null;
  product_price?: number | string | null;
  product_type: string;
  product_gender: string;
  product_age_group: string;
  product_status: string;
  product_image?: string | null;
}

interface SizeItem {
  size_id: number;
  size_name?: string;
  size_category?: string;
  size_unit?: string;
  size_status?: string;
  size_code?: string;
  size_label?: string;
}

interface ColorItem {
  color_id: number;
  color_name: string;
  color_group?: string;
  color_type?: string;
  color_status?: string;
  hex_code?: string | null;
  color_hex?: string | null;
}

interface ProductVariant extends Timestamped {
  variant_id?: number;
  product_variant_id?: number;
  id?: number;
  product_id: number;
  size_id: number;
  color_id: number;
  variant_location?: string;
  rack_location?: string;
  variant_stock_quantity?: number;
  stock_quantity?: number;
  variant_status?: string;
  variant_last_restock_date?: string | null;
  variant_image?: string | null;
}

interface Supplier extends Timestamped {
  supplier_id: number;
  supplier_name: string;
  contact_person?: string | null;
  supplier_contact_person?: string | null;
  supplier_contact_number?: string | null;
  contact_number?: string | null;
  supplier_email?: string | null;
  email?: string | null;
  supplier_address?: string | null;
  address?: string | null;
  supplier_status?: string | null;
}

interface PurchaseOrder extends Timestamped {
  purchase_order_id?: number;
  po_id?: number;
  id?: number;
  supplier_id: number;
  employee_id?: number;
  product_id?: number | null;
  variant_id?: number | null;
  size_id?: number | null;
  color_id?: number | null;
  quantity?: number | string | null;
  order_date?: string;
  orderDate?: string;
  purchase_order_date?: string;
  status?: string;
  order_status?: string;
  po_status?: string;
  purchase_order_status?: string;
}

interface Employee extends Timestamped {
  employee_id: number;
  user_id?: number | null;
  status?: string;
  first_name?: string;
  last_name?: string;
  employee_first_name?: string;
  employee_last_name?: string;
  employee_name?: string;
  employee_full_name?: string;
  role?: string;
  position?: string;
  employee_role?: string;
  employee_position?: string;
  email?: string;
  employee_email?: string;
  contact_number?: string;
  employee_contact_number?: string;
  employee_status?: string;
}

interface StoreVideoItem {
  id: number;
  title: string;
  subtitle: string;
  src: string;
}

const DEFAULT_STORE_VIDEOS: StoreVideoItem[] = [
  {
    id: 1,
    title: "New Season Arrivals",
    subtitle: "Lookbook & Rack Showcase",
    src: "/video1.mp4",
  },
  {
    id: 2,
    title: "Denim & Essentials",
    subtitle: "Tailored Fit Collection",
    src: "/video2.mp4",
  },
  {
    id: 3,
    title: "Floor Merchandising",
    subtitle: "Curated Color Stories",
    src: "/video3.mp4",
  },
  {
    id: 4,
    title: "Storefront Preview",
    subtitle: "In-Store Visual Display",
    src: "/video4.mp4",
  },
];

interface ComboboxOption {
  value: string;
  label: string;
  sublabel?: string;
  swatchHex?: string;
}

interface SearchableComboboxProps {
  options: ComboboxOption[];
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  allowCreate?: boolean;
  onCreateNew?: (text: string) => Promise<void> | void;
  createLabelPrefix?: string;
  required?: boolean;
}

function SearchableCombobox({
  options,
  value,
  onChange,
  placeholder = "Search or select...",
  allowCreate = false,
  onCreateNew,
  createLabelPrefix = "Add",
  required = false,
}: SearchableComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value]
  );

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.sublabel || "").toLowerCase().includes(q)
    );
  }, [options, query]);

  const exactMatchExists = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return options.some((opt) => opt.label.toLowerCase() === q);
  }, [options, query]);

  const handleCreate = async () => {
    const trimmed = query.trim();
    if (!trimmed || !onCreateNew) return;
    setCreating(true);
    try {
      await onCreateNew(trimmed);
      setQuery("");
      setOpen(false);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        {selectedOption?.swatchHex && !open && (
          <span
            className="w-3.5 h-3.5 rounded-full border border-black/20 absolute left-3 pointer-events-none"
            style={{ backgroundColor: selectedOption.swatchHex }}
          />
        )}
        <input
          type="text"
          value={open ? query : selectedOption?.label || ""}
          onFocus={() => {
            setOpen(true);
            setQuery("");
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          placeholder={selectedOption ? selectedOption.label : placeholder}
          required={required && !value}
          className={`w-full ${selectedOption?.swatchHex && !open ? "pl-8" : "pl-3.5"
            } pr-9 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm text-[#1F1A14] placeholder:text-[#7A6F64] focus:outline-none focus:border-[#2A9D8F]`}
        />
        <button
          type="button"
          onClick={() => {
            setOpen((prev) => !prev);
            setQuery("");
          }}
          aria-label="Toggle options"
          className="absolute right-2 p-1 text-[#6B6056] hover:text-[#1F1A14] cursor-pointer"
        >
          <ChevronDown
            className={`w-4 h-4 transition-transform ${open ? "rotate-180" : ""
              }`}
          />
        </button>
      </div>

      {open && (
        <div className="absolute z-50 mt-1 w-full max-h-52 overflow-y-auto rounded-xl bg-[#FFFFFF] border border-[#D9CFC0] shadow-lg py-1">
          {filtered.length === 0 && !allowCreate && (
            <div className="px-3.5 py-2 text-xs text-[#7A6F64]">
              No matching options
            </div>
          )}

          {filtered.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                  setQuery("");
                }}
                className={`w-full px-3.5 py-2 text-left text-sm flex items-center justify-between gap-2 hover:bg-[#EFE7DB] cursor-pointer ${isSelected ? "bg-[#E3F3F0] font-semibold text-[#1F7A6F]" : ""
                  }`}
              >
                <span className="flex items-center gap-2 truncate">
                  {opt.swatchHex && (
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                      style={{ backgroundColor: opt.swatchHex }}
                    />
                  )}
                  <span className="truncate">{opt.label}</span>
                  {opt.sublabel && (
                    <span className="text-xs text-[#7A6F64] truncate">
                      {opt.sublabel}
                    </span>
                  )}
                </span>
                {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
              </button>
            );
          })}

          {allowCreate && query.trim() !== "" && !exactMatchExists && (
            <button
              type="button"
              disabled={creating}
              onClick={handleCreate}
              className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#1F7A6F] bg-[#E3F3F0]/60 hover:bg-[#DDEFEC] border-t border-[#EFE8DC] flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {creating
                  ? "Creating..."
                  : `${createLabelPrefix} "${query.trim()}"`}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const COLOR_SWATCH_MAP: Record<string, string> = {
  black: "#1F2937",
  "jet black": "#111827",
  white: "#F9FAFB",
  "off white": "#FAF7F0",
  ivory: "#FFFFF0",
  cream: "#F4EDE4",
  beige: "#E7D8C9",
  oatmeal: "#DFD3C3",
  sand: "#D8C3A5",
  khaki: "#C3B091",
  camel: "#C19A6B",
  taupe: "#8B7D6B",
  brown: "#7C4A2D",
  chocolate: "#4E342E",
  espresso: "#3E2723",
  tan: "#D2B48C",
  terracotta: "#E76F51",
  rust: "#B45309",
  burnt: "#D85F41",
  orange: "#EA580C",
  peach: "#FDBA74",
  apricot: "#FB923C",
  red: "#DC2626",
  crimson: "#B91C1C",
  maroon: "#7F1D1D",
  burgundy: "#800020",
  wine: "#722F37",
  coral: "#E07A5F",
  salmon: "#FA8072",
  pink: "#F472B6",
  "hot pink": "#EC4899",
  magenta: "#D946EF",
  blush: "#FBCFE8",
  "dusty rose": "#DCAE96",
  rose: "#F43F5E",
  mustard: "#EAB308",
  gold: "#D97706",
  yellow: "#FACC15",
  lemon: "#FEF08A",
  olive: "#556B2F",
  "army green": "#4B5320",
  moss: "#4A5D23",
  sage: "#9CAF88",
  mint: "#A7F3D0",
  "mint green": "#6EE7B7",
  green: "#16A34A",
  forest: "#14532D",
  emerald: "#059669",
  teal: "#0D9488",
  cyan: "#06B6D4",
  aqua: "#22D3EE",
  turquoise: "#14B8A6",
  blue: "#2563EB",
  "royal blue": "#1D4ED8",
  cobalt: "#1E40AF",
  "baby blue": "#93C5FD",
  "light blue": "#BAE6FD",
  "sky blue": "#7DD3FC",
  sky: "#7DD3FC",
  navy: "#1E3A8A",
  "navy blue": "#172554",
  denim: "#3B6998",
  indigo: "#4338CA",
  purple: "#7C3AED",
  violet: "#8B5CF6",
  plum: "#581C87",
  lilac: "#D8B4FE",
  lavender: "#C4B5FD",
  gray: "#6B7280",
  grey: "#6B7280",
  "light gray": "#D1D5DB",
  "light grey": "#D1D5DB",
  silver: "#9CA3AF",
  slate: "#5A5047",
  charcoal: "#374151",
};

function recognizeColorHex(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  if (/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(raw)) {
    return raw.toUpperCase();
  }
  const lower = raw.toLowerCase();
  if (COLOR_SWATCH_MAP[lower]) return COLOR_SWATCH_MAP[lower];

  // Match longest multi-word or partial color keyword
  const sortedKeys = Object.keys(COLOR_SWATCH_MAP).sort(
    (a, b) => b.length - a.length
  );
  for (const key of sortedKeys) {
    if (lower.includes(key)) return COLOR_SWATCH_MAP[key];
  }

  // Fallback check against native CSS color names in browser
  if (typeof window !== "undefined" && typeof Option !== "undefined") {
    const style = new Option().style;
    style.color = lower.replace(/\s+/g, "");
    if (style.color) {
      const ctx = document.createElement("canvas").getContext("2d");
      if (ctx) {
        ctx.fillStyle = style.color;
        const parsed = ctx.fillStyle;
        if (/^#[0-9A-Fa-f]{6}$/.test(parsed)) {
          return parsed.toUpperCase();
        }
      }
    }
  }
  return null;
}

function inferColorGroup(name: string): string {
  const lower = name.trim().toLowerCase();
  if (
    lower.includes("black") ||
    lower.includes("white") ||
    lower.includes("gray") ||
    lower.includes("grey") ||
    lower.includes("charcoal")
  ) {
    return "Monochrome";
  }
  if (
    lower.includes("beige") ||
    lower.includes("khaki") ||
    lower.includes("cream") ||
    lower.includes("brown") ||
    lower.includes("tan")
  ) {
    return "Neutral";
  }
  if (
    lower.includes("pastel") ||
    lower.includes("baby") ||
    lower.includes("blush") ||
    lower.includes("lavender") ||
    lower.includes("sage") ||
    lower.includes("mint")
  ) {
    return "Pastel";
  }
  return "Standard";
}

function resolveSizeLabel(size?: SizeItem): string {
  if (!size) return "N/A";
  return (
    size.size_name ||
    size.size_code ||
    size.size_label ||
    `Size #${size.size_id}`
  );
}

function getVariantId(v: ProductVariant): number | undefined {
  return v.variant_id ?? v.product_variant_id ?? v.id;
}

function getVariantQty(v: ProductVariant): number {
  return Number(v.variant_stock_quantity ?? v.stock_quantity ?? 0);
}

function getVariantLoc(v: ProductVariant): string {
  return v.variant_location || v.rack_location || "Unassigned";
}

function getSupplierContact(sup: Supplier): string {
  return sup.supplier_contact_number || sup.contact_number || "";
}

function getSupplierEmail(sup: Supplier): string {
  return sup.supplier_email || sup.email || "";
}

function getSupplierAddress(sup: Supplier): string {
  return sup.supplier_address || sup.address || "";
}

function getEmployeeFullName(emp: Employee): string {
  const combined = `${emp.employee_first_name || emp.first_name || ""} ${emp.employee_last_name || emp.last_name || ""
    }`.trim();
  return (
    emp.employee_full_name ||
    emp.employee_name ||
    combined ||
    `Employee #${emp.employee_id}`
  );
}

function getEmployeeRole(emp: Employee): string {
  return (
    emp.employee_role ||
    emp.employee_position ||
    emp.role ||
    emp.position ||
    "Staff"
  );
}

function getEmployeeEmail(emp: Employee): string {
  return emp.employee_email || emp.email || "";
}

function getEmployeeContact(emp: Employee): string {
  return emp.employee_contact_number || emp.contact_number || "";
}

function getStockBadge(qty: number) {
  if (qty <= 0) {
    return {
      label: "Out of Stock",
      classes: "bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]",
      icon: XCircle,
    };
  }
  if (qty <= 10) {
    return {
      label: "Low Stock",
      classes: "bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]",
      icon: AlertTriangle,
    };
  }
  return {
    label: "In Stock",
    classes: "bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]",
    icon: CheckCircle2,
  };
}


const ROLE_OPTIONS = [
  "Manager",
  "Rack Supervisor",
  "Inventory Staff",
  "Cashier",
  "Sales Associate",
  "Stock Clerk",
  "Visual Merchandiser",
];

const ORDER_STATUSES = [
  "Draft",
  "Pending",
  "Approved",
  "In Transit",
  "Partially Received",
  "Completed",
  "Cancelled",
];

function getOrderStatusClasses(status?: string | null): string {
  // Standard status colors: gray = waiting, blue = approved, purple = on the move,
  // amber = partial / needs attention, green = done, red = cancelled.
  switch ((status || "Pending").toLowerCase()) {
    case "draft":
      return "bg-[#FFFFFF] text-[#78716C] border-[#D6D3D1]";
    case "pending":
      return "bg-[#E7E5E4] text-[#44403C] border-[#D6D3D1]";
    case "approved":
      return "bg-[#DBEAFE] text-[#1D4ED8] border-[#BFDBFE]";
    case "in transit":
    case "shipped":
      return "bg-[#EDE9FE] text-[#6D28D9] border-[#DDD6FE]";
    case "partially received":
      return "bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]";
    case "completed":
    case "delivered":
    case "received":
      return "bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]";
    case "cancelled":
    case "canceled":
    case "rejected":
      return "bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]";
    default:
      return "bg-[#E7E5E4] text-[#44403C] border-[#D6D3D1]";
  }
}

// Active = green, Inactive = gray (suppliers, employees, etc.)
function getActiveStatusClasses(status?: string | null): string {
  return (status || "Active").toLowerCase() === "inactive"
    ? "bg-[#E7E5E4] text-[#57534E]"
    : "bg-[#DCFCE7] text-[#166534]";
}

// Safe fallback for snake_case (MySQL) vs camelCase (TypeORM/NestJS) timestamps
function getCreatedAt(item: Timestamped): string | null {
  return item.created_at ?? item.createdAt ?? null;
}

function getUpdatedAt(item: Timestamped): string | null {
  return item.updated_at ?? item.updatedAt ?? null;
}

// e.g. "Nov 26, 2026 · 09:07 PM"
function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  const datePart = d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const timePart = d.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  return `${datePart} · ${timePart}`;
}

function formatDateOnly(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getEmployeeStatus(emp: Employee): string {
  return emp.employee_status || emp.status || "Active";
}

function getOrderId(po: PurchaseOrder): number | undefined {
  return po.purchase_order_id ?? po.po_id ?? po.id;
}

function getOrderDate(po: PurchaseOrder): string | null {
  return po.order_date ?? po.orderDate ?? po.purchase_order_date ?? null;
}

function getOrderStatus(po: PurchaseOrder): string {
  return (
    po.status ||
    po.order_status ||
    po.po_status ||
    po.purchase_order_status ||
    "Pending"
  );
}

function getOrderQty(po: PurchaseOrder): number | null {
  if (po.quantity === null || po.quantity === undefined || po.quantity === "")
    return null;
  const n = Number(po.quantity);
  return Number.isNaN(n) ? null : n;
}

// Splits an address into location segments (city / province), dropping street numbers and the country
function getSupplierLocations(address: string): string[] {
  return address
    .split(",")
    .map((seg) => seg.trim())
    .filter(
      (seg) => seg && !/^philippines$/i.test(seg) && !/^\d/.test(seg)
    );
}

async function readErrorMessage(res: Response, fallback: string) {
  try {
    const text = await res.text();
    if (!text) return fallback;
    try {
      const json = JSON.parse(text);
      const msg = Array.isArray(json?.message)
        ? json.message.join(", ")
        : json?.message || json?.error;
      return msg ? String(msg) : fallback;
    } catch {
      return text.length < 200 ? text : fallback;
    }
  } catch {
    return fallback;
  }
}

function RefreshIconButton({
  onClick,
  loading,
  tone = "light",
}: {
  onClick: () => void;
  loading: boolean;
  tone?: "light" | "hero";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title="Refresh data"
      aria-label="Refresh data"
      className={`inline-flex items-center justify-center w-9 h-9 rounded-full border transition-colors cursor-pointer shrink-0 ${tone === "hero"
        ? "bg-[#FFFFFF]/95 backdrop-blur-xs border-[#E6DDD0] hover:bg-[#FFFFFF] shadow-xs"
        : "bg-[#FFFFFF] border-[#E6DDD0] hover:bg-[#FAF6F0]"
        }`}
    >
      <RefreshCw
        className={`w-4 h-4 text-[#1F7A6F] ${loading ? "animate-spin" : ""}`}
      />
    </button>
  );
}

function TimestampFooter({ record }: { record: Timestamped }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-[#7A6F64]">
      <span className="inline-flex items-center gap-1">
        <Clock className="w-2.5 h-2.5" />
        Created {formatDateTime(getCreatedAt(record))}
      </span>
      <span>Updated {formatDateTime(getUpdatedAt(record))}</span>
    </div>
  );
}

function TimestampCells({ record }: { record: Timestamped }) {
  return (
    <>
      <td className="py-3.5 px-4 text-xs text-[#6B6056] whitespace-nowrap">
        {formatDateTime(getCreatedAt(record))}
      </td>
      <td className="py-3.5 px-4 text-xs text-[#6B6056] whitespace-nowrap">
        {formatDateTime(getUpdatedAt(record))}
      </td>
    </>
  );
}

function TimestampHeaders() {
  return (
    <>
      <th className="py-3.5 px-4 whitespace-nowrap">Created At</th>
      <th className="py-3.5 px-4 whitespace-nowrap">Updated At</th>
    </>
  );
}

interface DetailRowItem {
  label: string;
  value: React.ReactNode;
}

function DetailsModal({
  title,
  subtitle,
  rows,
  record,
  onClose,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  rows: DetailRowItem[];
  record: Timestamped;
  onClose: () => void;
  children?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const allRows: DetailRowItem[] = [
    ...rows,
    { label: "Created At", value: formatDateTime(getCreatedAt(record)) },
    { label: "Updated At", value: formatDateTime(getUpdatedAt(record)) },
  ];

  return (
    <div
      className="fixed inset-0 z-[60] bg-[#0C0A07]/40 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white/75 backdrop-blur-2xl backdrop-saturate-150 border border-white/70 rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between pb-3 border-b border-[#EFE8DC]">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#1F7A6F]">
              View Details
            </p>
            <h2 className="text-lg font-bold text-[#1F1A14] truncate">
              {title}
            </h2>
            {subtitle && <p className="text-xs text-[#6B6056]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-[#EFE7DB] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <dl className="mt-4 divide-y divide-[#EFE8DC]">
          {allRows.map((row) => (
            <div
              key={row.label}
              className="py-2.5 grid grid-cols-[130px_1fr] gap-3 text-sm"
            >
              <dt className="text-xs font-semibold uppercase tracking-wide text-[#6B6056] pt-0.5">
                {row.label}
              </dt>
              <dd className="text-[#1F1A14] break-words">{row.value}</dd>
            </div>
          ))}
        </dl>

        {children}

        {footer && (
          <div className="mt-4 pt-3 border-t border-[#EFE8DC] flex flex-wrap justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

interface ConfirmState {
  title: string;
  itemName?: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  onConfirm: () => Promise<void> | void;
}

// Reusable "Are you sure?" dialog (same look & behaviour as shadcn's AlertDialog)
function ConfirmDialog({
  state,
  loading,
  onCancel,
  onConfirm,
}: {
  state: ConfirmState | null;
  loading: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    if (!state) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state, loading, onCancel]);

  if (!state) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-[80] bg-[#0C0A07]/50 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => {
        if (!loading) onCancel();
      }}
    >
      <div
        className="bg-white/85 backdrop-blur-2xl backdrop-saturate-150 border border-white/70 rounded-3xl max-w-sm w-full p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <span className="shrink-0 w-10 h-10 rounded-full bg-[#FDE8E4] text-[#C4532F] flex items-center justify-center">
            <Trash2 className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <h2
              id="confirm-dialog-title"
              className="text-lg font-bold text-[#1F1A14]"
            >
              {state.title}
            </h2>
            <p className="mt-1 text-sm text-[#6B6056] break-words">
              Are you sure you want to delete{" "}
              {state.itemName ? (
                <span className="font-semibold text-[#1F1A14]">
                  &ldquo;{state.itemName}&rdquo;
                </span>
              ) : (
                "this item"
              )}
              ? This action cannot be undone.
            </p>
            {state.description && (
              <p className="mt-2 text-xs text-[#7A6F64]">{state.description}</p>
            )}
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="px-4 py-2 rounded-full text-sm font-medium text-[#5A5047] hover:bg-[#EFE7DB] disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="px-5 py-2 rounded-full text-sm font-medium bg-[#C4532F] text-white hover:bg-[#A8431F] disabled:opacity-60 cursor-pointer"
          >
            {loading ? "Deleting..." : state.confirmLabel || "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}

type ViewTarget =
  | { kind: "category"; item: Category }
  | { kind: "variant"; item: ProductVariant }
  | { kind: "order"; item: PurchaseOrder }
  | { kind: "supplier"; item: Supplier }
  | { kind: "employee"; item: Employee };

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["700", "800"],
});

export default function DashboardPage() {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Delete confirmation dialog
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [confirming, setConfirming] = useState(false);

  // Core datasets
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [sizes, setSizes] = useState<SizeItem[]>([]);
  const [colors, setColors] = useState<ColorItem[]>([]);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [users, setUsers] = useState<UserAccount[]>([]);

  // Staff restock requests (approval queue)
  const [staffRequests, setStaffRequests] = useState<StaffRequest[]>([]);
  const [reqError, setReqError] = useState<string | null>(null);
  const [reqFilter, setReqFilter] = useState<"all" | ReqStatus>("all");
  const [reqSearch, setReqSearch] = useState("");
  const [reqBusyId, setReqBusyId] = useState<number | null>(null);
  const [declineFor, setDeclineFor] = useState<number | null>(null);
  const [declineNote, setDeclineNote] = useState("");
  // stopgap: who handled each request in THIS browser, used only when the server doesn't send it back
  const [reqHandlers, setReqHandlers] = useState<Record<number, string>>({});
  useEffect(() => {
    try {
      const raw = localStorage.getItem("clothrack_request_handlers");
      if (raw) setReqHandlers(JSON.parse(raw));
    } catch {
      /* ignore */
    }
  }, []);

  // Local image & custom color hex overrides
  const [customImages, setCustomImages] = useState<Record<string, string>>({});
  const [customColorHexMap, setCustomColorHexMap] = useState<
    Record<string, string>
  >({});

  // Overview 4 Store Videos state (single cross-fading looping showcase)
  const [storeVideos, setStoreVideos] =
    useState<StoreVideoItem[]>(DEFAULT_STORE_VIDEOS);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [videoDrafts, setVideoDrafts] =
    useState<StoreVideoItem[]>(DEFAULT_STORE_VIDEOS);
  const [brokenVideoIds, setBrokenVideoIds] = useState<Record<number, boolean>>(
    {}
  );
  const [activeVideoIndex, setActiveVideoIndex] = useState<number>(0);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const transitioningRef = useRef<boolean>(false);

  // Products & Racks UI controls & filters
  const [stockFilter, setStockFilter] = useState<
    "all" | "in_stock" | "low_stock" | "out_of_stock"
  >("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [genderFilter, setGenderFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");

  // Suppliers & Employees view toggles
  const [supplierViewMode, setSupplierViewMode] = useState<"grid" | "table">(
    "table"
  );
  const [employeeViewMode, setEmployeeViewMode] = useState<"grid" | "table">(
    "table"
  );

  // Orders view toggle + unified read-only View Details target
  const [orderViewMode, setOrderViewMode] = useState<"grid" | "table">("table");
  const [viewTarget, setViewTarget] = useState<ViewTarget | null>(null);

  // Suppliers search & location filter
  const [supplierSearch, setSupplierSearch] = useState("");
  const [supplierLocation, setSupplierLocation] = useState("all");

  // Employees search & filters
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [employeeRoleFilter, setEmployeeRoleFilter] = useState("all");
  const [employeeStatusFilter, setEmployeeStatusFilter] = useState<
    "all" | "Active" | "Inactive"
  >("all");

  // Local fallback map for Product -> Supplier link (used if backend has no supplier_id column)
  const [productSupplierMap, setProductSupplierMap] = useState<
    Record<string, string>
  >({});

  // Local fallback map for Purchase Order line details (product_id, variant_id, quantity, status, order_date)
  const [orderMetaMap, setOrderMetaMap] = useState<
    Record<
      string,
      {
        product_id?: number;
        variant_id?: number;
        quantity?: number;
        order_date?: string;
        status?: string;
        stockApplied?: boolean;
      }
    >
  >({});

  // Per-card interactive selections
  const [selectedColorByProduct, setSelectedColorByProduct] = useState<
    Record<number, number>
  >({});
  const [selectedSizeByProduct, setSelectedSizeByProduct] = useState<
    Record<number, number>
  >({});

  // Fullscreen Image Lightbox + Zoom state
  const [lightboxData, setLightboxData] = useState<{
    url: string;
    title: string;
    subtitle?: string;
  } | null>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(1);

  // Product Modal state
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productForm, setProductForm] = useState({
    category_id: "",
    product_name: "",
    product_brand: "",
    product_price: "",
    product_type: "Apparel",
    product_gender: "Unisex",
    product_age_group: "Adult",
    product_status: "Active",
    product_image: "",
    supplier_id: "",
  });

  // Variant Modal state
  const [variantModalOpen, setVariantModalOpen] = useState(false);
  const [editingVariant, setEditingVariant] = useState<ProductVariant | null>(
    null
  );
  const [variantForm, setVariantForm] = useState({
    product_id: "",
    size_id: "",
    color_id: "",
    variant_location: "",
    variant_stock_quantity: "0",
    variant_last_restock_date: "",
    variant_image: "",
  });

  // Sizes & Colors Modal state
  const [attributesModalOpen, setAttributesModalOpen] = useState(false);
  const [attrFeedback, setAttrFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [newSizeName, setNewSizeName] = useState("");
  const [newSizeCategory, setNewSizeCategory] = useState("Apparel");
  const [newColorName, setNewColorName] = useState("");
  const [newColorHex, setNewColorHex] = useState("#E76F51");
  const [colorHexManuallyEdited, setColorHexManuallyEdited] = useState(false);

  // Inspect Product Modal
  const [inspectProduct, setInspectProduct] = useState<Product | null>(null);

  // Category CRUD modal state (opens from "New Category" / pencil icon)
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [categoryViewMode, setCategoryViewMode] = useState<"grid" | "table">(
    "grid"
  );
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [categoryForm, setCategoryForm] = useState({
    category_name: "",
    category_description: "",
    category_image: "",
  });

  // Image source mode switchers ("path" for public/ path or URL, "file" for local device upload)
  const [categoryImageMode, setCategoryImageMode] = useState<"path" | "file">(
    "path"
  );
  const [productImageMode, setProductImageMode] = useState<"path" | "file">(
    "path"
  );
  const [variantImageMode, setVariantImageMode] = useState<"path" | "file">(
    "path"
  );

  const toAssetSlug = (name: string, fallback = "item") =>
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || fallback;

  const handleLocalImageSelect = (
    e: React.ChangeEvent<HTMLInputElement>,
    onDataUrl: (dataUrl: string) => void,
    _folderHint: string
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setErrorBanner("Please choose a PNG, JPG or WEBP image. For other types, use a link.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      const img = new window.Image();
      img.onload = () => {
        const MAX = 800;
        const scale = Math.min(1, MAX / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        onDataUrl(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.onerror = () => setErrorBanner("Could not read that image. Try another file.");
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  // Purchase Order CRUD Modal state
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<PurchaseOrder | null>(null);
  const [orderForm, setOrderForm] = useState({
    product_id: "",
    variant_id: "",
    quantity: "",
    supplier_id: "",
    employee_id: "",
    order_date: "",
    status: "Draft",
  });

  // Supplier CRUD Modal state
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [supplierForm, setSupplierForm] = useState({
    supplier_name: "",
    contact_person: "",
    supplier_contact_number: "",
    supplier_email: "",
    supplier_address: "",
    supplier_status: "Active",
  });

  // Employee CRUD Modal state
  const [employeeModalOpen, setEmployeeModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [employeeForm, setEmployeeForm] = useState({
    user_id: "",
    first_name: "",
    last_name: "",
    role: "Inventory Staff",
    email: "",
    contact_number: "",
    status: "Active",
  });

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  };

  const askConfirm = (opts: ConfirmState) => setConfirmState(opts);

  const runConfirm = async () => {
    if (!confirmState) return;
    setConfirming(true);
    try {
      await confirmState.onConfirm();
    } finally {
      setConfirming(false);
      setConfirmState(null);
    }
  };

  const openLightbox = (url: string, title: string, subtitle?: string) => {
    if (!url) return;
    setZoomLevel(1);
    setLightboxData({ url, title, subtitle });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxData(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    try {
      const savedImgs = localStorage.getItem("clothrack_custom_images");
      if (savedImgs) setCustomImages(JSON.parse(savedImgs));

      const savedHex = localStorage.getItem("clothrack_color_hex_map");
      if (savedHex) setCustomColorHexMap(JSON.parse(savedHex));

      const savedProdSup = localStorage.getItem("clothrack_product_suppliers");
      if (savedProdSup) setProductSupplierMap(JSON.parse(savedProdSup));

      const savedOrderMeta = localStorage.getItem("clothrack_order_meta");
      if (savedOrderMeta) setOrderMetaMap(JSON.parse(savedOrderMeta));

      const savedVideos = localStorage.getItem("clothrack_store_videos");
      if (savedVideos) {
        const parsed = JSON.parse(savedVideos);
        if (Array.isArray(parsed) && parsed.length === 4) {
          const normalized = parsed.map((item: StoreVideoItem) => ({
            ...item,
            src:
              typeof item.src === "string"
                ? item.src.replace(/^\/videos\/(video[1-4]\.mp4)$/, "/$1")
                : item.src,
          }));
          setStoreVideos(normalized);
        }
      }
    } catch {
      // ignore storage parse issues
    }
  }, []);

  // Control smooth cross-fading playback between the 4 videos
  useEffect(() => {
    if (activeTab !== "overview") return;
    transitioningRef.current = false;

    const currentVid = videoRefs.current[activeVideoIndex];
    if (currentVid) {
      currentVid.currentTime = 0;
      currentVid.play().catch(() => { });
    }

    const cleanupTimer = setTimeout(() => {
      videoRefs.current.forEach((vidEl, idx) => {
        if (vidEl && idx !== activeVideoIndex) {
          vidEl.pause();
        }
      });
    }, 1050);

    return () => clearTimeout(cleanupTimer);
  }, [activeVideoIndex, activeTab, storeVideos]);

  const persistCustomImage = (key: string, url: string) => {
    setCustomImages((prev) => {
      const next = { ...prev };
      if (url.trim()) {
        next[key] = url.trim();
      } else {
        delete next[key];
      }
      try {
        localStorage.setItem("clothrack_custom_images", JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  };

  const persistColorHex = (colorName: string, hex: string) => {
    const key = colorName.trim().toLowerCase();
    if (!key || !hex) return;
    setCustomColorHexMap((prev) => {
      const next = { ...prev, [key]: hex };
      try {
        localStorage.setItem("clothrack_color_hex_map", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const persistProductSupplier = (productId: number, supplierId: string) => {
    setProductSupplierMap((prev) => {
      const next = { ...prev };
      if (supplierId) {
        next[String(productId)] = supplierId;
      } else {
        delete next[String(productId)];
      }
      try {
        localStorage.setItem(
          "clothrack_product_suppliers",
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      return next;
    });
  };

  const getProductSupplierId = (prod: Product): string => {
    if (prod.supplier_id) return String(prod.supplier_id);
    return productSupplierMap[String(prod.product_id)] || "";
  };

  const persistOrderMeta = (
    orderId: number,
    patch: {
      product_id?: number;
      variant_id?: number;
      quantity?: number;
      order_date?: string;
      status?: string;
      stockApplied?: boolean;
    }
  ) => {
    setOrderMetaMap((prev) => {
      const key = String(orderId);
      const next = {
        ...prev,
        [key]: { ...(prev[key] || {}), ...patch },
      };
      try {
        localStorage.setItem("clothrack_order_meta", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const resolveOrderDisplay = (po: PurchaseOrder) => {
    const id = getOrderId(po);
    const meta = id !== undefined ? orderMetaMap[String(id)] : undefined;
    const productId = po.product_id ?? meta?.product_id ?? null;
    const variantId = po.variant_id ?? meta?.variant_id ?? null;
    const qty = getOrderQty(po) ?? meta?.quantity ?? null;
    const orderDate = getOrderDate(po) ?? meta?.order_date ?? null;
    // Prefer backend status if changed from Pending, otherwise use saved status fallback
    const backendStatus = getOrderStatus(po);
    const status =
      backendStatus && backendStatus !== "Pending"
        ? backendStatus
        : meta?.status || backendStatus || "Pending";
    return { id, meta, productId, variantId, qty, orderDate, status };
  };

  const resolveSwatchHex = (color?: ColorItem): string => {
    if (!color) return "#D6CFC2";
    const explicit = color.hex_code || color.color_hex;
    if (explicit && /^#[0-9A-Fa-f]{3,8}$/.test(explicit.trim())) {
      return explicit.trim();
    }
    const key = (color.color_name || "").trim().toLowerCase();
    if (customColorHexMap[key]) return customColorHexMap[key];
    const recognized = recognizeColorHex(key);
    if (recognized) return recognized;
    return "#C8BFA8";
  };

  const authHeaders = () => {
    const token = getAccessToken();
    return {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const safeFetchList = async <T,>(
    endpoint: string,
    silent401 = false
  ): Promise<T[]> => {
    try {
      const res = await fetch(`${API_BASE}${endpoint}`, {
        headers: authHeaders(),
      });
      if (res.status === 401) {
        if (silent401) return [];
        clearTokens();
        router.push("/login");
        return [];
      }
      if (!res.ok) return [];
      const data = await res.json();
      if (Array.isArray(data)) return data;
      if (data && Array.isArray(data.data)) return data.data;
      return [];
    } catch {
      return [];
    }
  };

  const loadStaffRequests = async () => {
    try {
      const res = await fetch(`${API_BASE}${RESTOCK_REQUEST_PATH}`, { headers: authHeaders() });
      if (!res.ok) {
        let msg = "Could not load staff requests.";
        try {
          const j = await res.json();
          if (typeof j?.message === "string") msg = j.message;
        } catch {
          /* no message */
        }
        setReqError(
          res.status === 404
            ? `The server has no request list yet (GET ${RESTOCK_REQUEST_PATH}).`
            : msg
        );
        setStaffRequests([]);
        return;
      }
      const data = await res.json();
      setStaffRequests(Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : []);
      setReqError(null);
    } catch {
      setReqError("Could not reach the server to load staff requests.");
    }
  };

  const loadAllData = async () => {
    const token = getAccessToken();
    if (!token) {
      router.push("/login");
      return;
    }

    setLoading(true);
    setErrorBanner(null);

    const [
      catData,
      prodData,
      sizeData,
      colorData,
      varData,
      supData,
      poHyphenData,
      empData,
      userData,
    ] = await Promise.all([
      safeFetchList<Category>("/category"),
      safeFetchList<Product>("/product"),
      safeFetchList<SizeItem>("/sizes"),
      safeFetchList<ColorItem>("/color"),
      safeFetchList<ProductVariant>("/product_variant"),
      safeFetchList<Supplier>("/supplier"),
      safeFetchList<PurchaseOrder>("/purchase-order"),
      safeFetchList<Employee>("/employee"),
      safeFetchList<UserAccount>("/users", true),
    ]);

    let finalPoData = poHyphenData;
    if (finalPoData.length === 0) {
      const poUnderscoreData = await safeFetchList<PurchaseOrder>(
        "/purchase_order"
      );
      if (poUnderscoreData.length > 0) finalPoData = poUnderscoreData;
    }

    setCategories(catData);
    setProducts(prodData);
    setSizes(sizeData);
    setColors(colorData);
    setVariants(varData);
    setSuppliers(supData);
    setOrders(finalPoData);
    setEmployees(empData);

    let finalUsers = userData;
    if (finalUsers.length === 0) {
      const singularUsers = await safeFetchList<UserAccount>("/user", true);
      if (singularUsers.length > 0) finalUsers = singularUsers;
    }
    setUsers(finalUsers);
    await loadStaffRequests();
    setLoading(false);
  };

  useEffect(() => {
    const role = getUserRole();
    if (!getAccessToken()) router.push("/login");
    else if (role !== "manager" && role !== "admin") router.push(homeForRole(role));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadAllData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogout = () => {
    clearTokens();
    router.push("/login");
  };

  // Lookup maps
  const categoryMap = useMemo(() => {
    const map = new Map<number, Category>();
    categories.forEach((c) => map.set(c.category_id, c));
    return map;
  }, [categories]);

  const sizeMap = useMemo(() => {
    const map = new Map<number, SizeItem>();
    sizes.forEach((s) => map.set(s.size_id, s));
    return map;
  }, [sizes]);

  const colorMap = useMemo(() => {
    const map = new Map<number, ColorItem>();
    colors.forEach((c) => map.set(c.color_id, c));
    return map;
  }, [colors]);

  const variantsByProduct = useMemo(() => {
    const map = new Map<number, ProductVariant[]>();
    variants.forEach((v) => {
      const list = map.get(v.product_id) || [];
      list.push(v);
      map.set(v.product_id, list);
    });
    return map;
  }, [variants]);

  // Searchable Combobox Options
  const categoryOptions: ComboboxOption[] = useMemo(
    () =>
      categories.map((c) => ({
        value: String(c.category_id),
        label: c.category_name,
      })),
    [categories]
  );

  const productOptions: ComboboxOption[] = useMemo(
    () =>
      products.map((p) => ({
        value: String(p.product_id),
        label: p.product_name,
        sublabel: p.product_brand ? `(${p.product_brand})` : undefined,
      })),
    [products]
  );

  const sizeOptions: ComboboxOption[] = useMemo(
    () =>
      sizes.map((s) => ({
        value: String(s.size_id),
        label: resolveSizeLabel(s),
      })),
    [sizes]
  );

  const colorOptions: ComboboxOption[] = useMemo(
    () =>
      colors.map((c) => ({
        value: String(c.color_id),
        label: c.color_name,
        swatchHex: resolveSwatchHex(c),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [colors, customColorHexMap]
  );

  const supplierOptions: ComboboxOption[] = useMemo(
    () =>
      suppliers.map((s) => ({
        value: String(s.supplier_id),
        label: s.supplier_name,
      })),
    [suppliers]
  );

  const employeeOptions: ComboboxOption[] = useMemo(
    () =>
      employees.map((emp) => ({
        value: String(emp.employee_id),
        label: getEmployeeFullName(emp),
      })),
    [employees]
  );

  // Filtered products
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((prod) => {
      const prodVariants = variantsByProduct.get(prod.product_id) || [];
      const catName =
        categoryMap.get(prod.category_id)?.category_name?.toLowerCase() || "";

      if (
        categoryFilter !== "all" &&
        String(prod.category_id) !== categoryFilter
      ) {
        return false;
      }

      if (
        genderFilter !== "all" &&
        (prod.product_gender || "").toLowerCase() !==
        genderFilter.toLowerCase()
      ) {
        return false;
      }

      // a product matches if ANY of its variants matches (same rules as the badge)
      const qtys = prodVariants.map((v) => getVariantQty(v));

      if (stockFilter === "in_stock" && !qtys.some((q) => q > 10)) return false;
      if (stockFilter === "low_stock" && !qtys.some((q) => q > 0 && q <= 10))
        return false;
      if (
        stockFilter === "out_of_stock" &&
        !(qtys.length === 0 || qtys.some((q) => q <= 0))
      )
        return false;

      if (!q) return true;

      const matchesProduct =
        prod.product_name.toLowerCase().includes(q) ||
        (prod.product_brand || "").toLowerCase().includes(q) ||
        catName.includes(q);

      const matchesVariant = prodVariants.some((v) => {
        const sLabel = resolveSizeLabel(sizeMap.get(v.size_id)).toLowerCase();
        const cName = (
          colorMap.get(v.color_id)?.color_name || ""
        ).toLowerCase();
        const rack = getVariantLoc(v).toLowerCase();
        return sLabel.includes(q) || cName.includes(q) || rack.includes(q);
      });

      return matchesProduct || matchesVariant;
    });
  }, [
    products,
    variantsByProduct,
    categoryMap,
    sizeMap,
    colorMap,
    categoryFilter,
    genderFilter,
    stockFilter,
    searchQuery,
  ]);

  const handleSelectCategoryToProducts = (categoryId: number) => {
    setCategoryFilter(String(categoryId));
    setStockFilter("all");
    setGenderFilter("all");
    setSearchQuery("");
    setActiveTab("products");
  };

  // ================= UNIFIED MUTATION HELPER =================
  const apiMutation = async (
    paths: string[],
    methods: ("POST" | "PUT" | "PATCH" | "DELETE")[],
    payloads: (Record<string, unknown> | undefined)[] = [undefined],
    fallbackError = "Operation failed."
  ) => {
    let lastError = fallbackError;

    for (const path of paths) {
      for (const method of methods) {
        for (const body of payloads) {
          const res = await fetch(`${API_BASE}${path}`, {
            method,
            headers: authHeaders(),
            ...(body ? { body: JSON.stringify(body) } : {}),
          });

          if (res.status === 401) {
            clearTokens();
            router.push("/login");
            throw new Error("Session expired. Please log in again.");
          }

          if (res.ok) {
            const text = await res.text();
            if (!text) return {};
            try {
              return JSON.parse(text);
            } catch {
              return {};
            }
          }

          lastError = await readErrorMessage(res, fallbackError);

          // If endpoint or HTTP method doesn't exist, try next method (e.g. PUT -> PATCH) or path
          if (res.status === 404 || res.status === 405) {
            break;
          }

          // If 400 or 500 and there are stricter fallback payload shapes left, try next payload
          if ((res.status === 400 || res.status === 500) && payloads.length > 1) {
            continue;
          }

          // Surface clear MySQL foreign key / server errors
          const lower = lastError.toLowerCase();
          if (
            lower.includes("foreign key") ||
            lower.includes("referenced") ||
            lower.includes("constraint") ||
            res.status === 500
          ) {
            throw new Error(
              `Cannot complete action: this record may still be linked to other items (${lastError}).`
            );
          }

          throw new Error(lastError);
        }
      }
    }

    throw new Error(lastError);
  };

  // ================= PRODUCT CRUD HANDLERS =================
  const openCreateProductModal = () => {
    setEditingProduct(null);
    setProductImageMode("path");
    setProductForm({
      category_id:
        categoryFilter !== "all"
          ? categoryFilter
          : categories[0]
            ? String(categories[0].category_id)
            : "",
      product_name: "",
      product_brand: "",
      product_price: "",
      product_type: "Apparel",
      product_gender: "Unisex",
      product_age_group: "Adult",
      product_status: "Active",
      product_image: "",
      supplier_id: "",
    });
    setProductModalOpen(true);
  };

  const openEditProductModal = (prod: Product) => {
    const existingImg =
      prod.product_image || customImages[`product-${prod.product_id}`] || "";
    setEditingProduct(prod);
    setProductImageMode(existingImg.startsWith("data:") ? "file" : "path");
    setProductForm({
      category_id: String(prod.category_id),
      product_name: prod.product_name,
      product_brand: prod.product_brand || "",
      product_price:
        prod.product_price !== null && prod.product_price !== undefined
          ? String(prod.product_price)
          : "",
      product_type: prod.product_type || "Apparel",
      product_gender: prod.product_gender || "Unisex",
      product_age_group: prod.product_age_group || "Adult",
      product_status: prod.product_status || "Active",
      product_image: existingImg,
      supplier_id: getProductSupplierId(prod),
    });
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productForm.product_name.trim() || !productForm.category_id) return;

    setSubmitting(true);
    setErrorBanner(null);

    const parsedPrice =
      productForm.product_price.trim() !== ""
        ? Number(productForm.product_price)
        : null;

    const basePayload: Record<string, unknown> = {
      category_id: Number(productForm.category_id),
      product_name: productForm.product_name.trim(),
      product_brand: productForm.product_brand.trim() || null,
      product_price:
        parsedPrice !== null && !Number.isNaN(parsedPrice) ? parsedPrice : null,
      product_type: productForm.product_type.trim() || "Apparel",
      product_gender: productForm.product_gender,
      product_age_group: productForm.product_age_group,
      product_status: productForm.product_status,
      product_image: productForm.product_image.trim() || null,
    };

    const chosenSupplier = productForm.supplier_id
      ? Number(productForm.supplier_id)
      : null;
    const withSupplier: Record<string, unknown> = {
      ...basePayload,
      supplier_id: chosenSupplier,
    };

    const payloadCandidates =
      chosenSupplier !== null ||
        (editingProduct && getProductSupplierId(editingProduct))
        ? [withSupplier, basePayload]
        : [basePayload];

    try {
      const saved = await apiMutation(
        [
          editingProduct
            ? `/product/${editingProduct.product_id}`
            : "/product",
        ],
        editingProduct ? ["PUT", "PATCH"] : ["POST"],
        payloadCandidates,
        "Failed to save product."
      );

      const targetId = editingProduct
        ? editingProduct.product_id
        : saved?.product_id || saved?.id;

      if (targetId) {
        persistCustomImage(`product-${targetId}`, productForm.product_image);
        persistProductSupplier(Number(targetId), productForm.supplier_id);
      }

      setProductModalOpen(false);
      showToast(
        editingProduct
          ? "Product updated successfully."
          : "New product added."
      );
      await loadAllData();
    } catch (err: unknown) {
      setErrorBanner(
        err instanceof Error ? err.message : "Could not save product."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteProduct = (prod: Product) => {
    const prodVars = variantsByProduct.get(prod.product_id) || [];
    askConfirm({
      title: "Delete product",
      itemName: prod.product_name,
      description:
        prodVars.length > 0
          ? `This will delete the product and its ${prodVars.length} mapped variant(s).`
          : "This will permanently delete this product.",
      onConfirm: async () => {
        try {
          for (const v of prodVars) {
            const vId = getVariantId(v);
            if (vId !== undefined) {
              await apiMutation(
                [`/product_variant/${vId}`, `/product-variant/${vId}`],
                ["DELETE"],
                [undefined],
                "Could not delete one of this product's variants. Ensure no purchase orders reference it."
              );
            }
          }
          await apiMutation(
            [`/product/${prod.product_id}`],
            ["DELETE"],
            [undefined],
            "Unable to delete product. Remove any linked purchase orders first."
          );
          showToast(
            prodVars.length > 0
              ? "Product and its variants removed."
              : "Product removed."
          );
          await loadAllData();
        } catch (err: unknown) {
          setErrorBanner(
            err instanceof Error ? err.message : "Failed to delete product."
          );
        }
      },
    });
  };

  // ================= VARIANT CRUD HANDLERS (/product_variant) =================
  const openAddVariantModal = (preselectedProductId?: number) => {
    setEditingVariant(null);
    setVariantImageMode("path");
    const defaultProdId =
      preselectedProductId ||
      (products[0] ? products[0].product_id : undefined);
    setVariantForm({
      product_id: defaultProdId ? String(defaultProdId) : "",
      size_id: sizes[0] ? String(sizes[0].size_id) : "",
      color_id: colors[0] ? String(colors[0].color_id) : "",
      variant_location: "",
      variant_stock_quantity: "10",
      variant_last_restock_date: new Date().toISOString().split("T")[0],
      variant_image: "",
    });
    setVariantModalOpen(true);
  };

  const openEditVariantModal = (variant: ProductVariant) => {
    setEditingVariant(variant);
    const colorKey = `variant-${variant.product_id}-${variant.color_id}`;
    const existingImg = variant.variant_image || customImages[colorKey] || "";
    setVariantImageMode(existingImg.startsWith("data:") ? "file" : "path");
    setVariantForm({
      product_id: String(variant.product_id),
      size_id: String(variant.size_id),
      color_id: String(variant.color_id),
      variant_location: getVariantLoc(variant),
      variant_stock_quantity: String(getVariantQty(variant)),
      variant_last_restock_date: variant.variant_last_restock_date
        ? new Date(variant.variant_last_restock_date)
          .toISOString()
          .split("T")[0]
        : new Date().toISOString().split("T")[0],
      variant_image: existingImg,
    });
    setVariantModalOpen(true);
  };

  const handleSaveVariant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !variantForm.product_id ||
      !variantForm.size_id ||
      !variantForm.color_id ||
      !variantForm.variant_location.trim()
    ) {
      return;
    }

    setSubmitting(true);
    setErrorBanner(null);

    const prodId = Number(variantForm.product_id);
    const sizeId = Number(variantForm.size_id);
    const colorId = Number(variantForm.color_id);
    const qty = Math.max(0, Number(variantForm.variant_stock_quantity) || 0);
    const derivedStatus =
      qty <= 0 ? "Out of Stock" : qty <= 10 ? "Low Stock" : "In Stock";

    // Prevent duplicate 500 error: if exact (product_id, size_id, color_id) already exists, update it
    const existingMatch =
      editingVariant ||
      variants.find(
        (v) =>
          v.product_id === prodId &&
          v.size_id === sizeId &&
          v.color_id === colorId
      );

    const targetVariantId = existingMatch
      ? getVariantId(existingMatch)
      : undefined;

    try {
      if (targetVariantId !== undefined) {
        const baseUpdatePayload: Record<string, unknown> = {
          product_id: prodId,
          size_id: sizeId,
          color_id: colorId,
          variant_stock_quantity: qty,
          variant_location: variantForm.variant_location.trim(),
          variant_status: derivedStatus,
          variant_image: variantForm.variant_image.trim() || null,
        };
        const fullUpdatePayload: Record<string, unknown> = {
          ...baseUpdatePayload,
          ...(variantForm.variant_last_restock_date
            ? {
              variant_last_restock_date:
                variantForm.variant_last_restock_date,
            }
            : {}),
        };

        await apiMutation(
          [
            `/product_variant/${targetVariantId}`,
            `/product-variant/${targetVariantId}`,
          ],
          ["PUT", "PATCH"],
          [fullUpdatePayload, baseUpdatePayload],
          "Failed to update size/color variant."
        );
      } else {
        const createPayload: Record<string, unknown> = {
          product_id: prodId,
          size_id: sizeId,
          color_id: colorId,
          variant_stock_quantity: qty,
          variant_location: variantForm.variant_location.trim(),
          variant_status: derivedStatus,
          variant_image: variantForm.variant_image.trim() || null,
          variant_last_restock_date:
            variantForm.variant_last_restock_date ||
            new Date().toISOString().split("T")[0],
        };

        await apiMutation(
          ["/product_variant", "/product-variant"],
          ["POST"],
          [createPayload],
          "Failed to save size/color variant."
        );
      }

      persistCustomImage(
        `variant-${prodId}-${colorId}`,
        variantForm.variant_image
      );

      setSelectedColorByProduct((prev) => ({ ...prev, [prodId]: colorId }));
      setSelectedSizeByProduct((prev) => ({ ...prev, [prodId]: sizeId }));

      setVariantModalOpen(false);
      showToast(
        targetVariantId !== undefined
          ? "Variant shelf & stock updated."
          : "Size & color variant mapped to shelf."
      );
      await loadAllData();
    } catch (err: unknown) {
      setErrorBanner(
        err instanceof Error ? err.message : "Could not save variant."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteVariant = (variant: ProductVariant) => {
    const vId = getVariantId(variant);
    if (!vId) {
      setErrorBanner("Unable to determine variant ID for deletion.");
      return;
    }
    const prod = products.find((pr) => pr.product_id === variant.product_id);
    const label = [
      prod?.product_name,
      resolveSizeLabel(sizeMap.get(variant.size_id)),
      colorMap.get(variant.color_id)?.color_name,
    ]
      .filter(Boolean)
      .join(" · ");
    askConfirm({
      title: "Remove variant",
      itemName: label || `Variant #${vId}`,
      description: "This size & color will be removed from its shelf.",
      confirmLabel: "Remove",
      onConfirm: async () => {
        try {
          await apiMutation(
            [`/product_variant/${vId}`, `/product-variant/${vId}`],
            ["DELETE"],
            [undefined],
            "Failed to delete variant."
          );
          showToast("Variant removed.");
          await loadAllData();
        } catch (err: unknown) {
          setErrorBanner(
            err instanceof Error ? err.message : "Could not delete variant."
          );
        }
      },
    });
  };

  // ================= SIZES & COLORS HANDLERS =================
  const createSizeDirect = async (label: string, category = "Apparel") => {
    const trimmed = label.trim();
    const isNumeric = /^\d+$/.test(trimmed);
    const payload = {
      size_name: trimmed,
      size_category: category || "Apparel",
      size_unit: isNumeric ? "Inches" : "Standard",
      size_status: "Active",
    };

    const created = await apiMutation(
      ["/sizes"],
      ["POST"],
      [payload],
      "Could not add size."
    );
    await loadAllData();
    const newId = created?.size_id || created?.id;
    if (newId) {
      setVariantForm((prev) => ({ ...prev, size_id: String(newId) }));
    }
    setAttrFeedback({
      type: "success",
      text: `Size "${trimmed}" (${category}) has been added!`,
    });
    showToast(`Size "${trimmed}" added.`);
  };

  const createColorDirect = async (name: string, hex?: string) => {
    const trimmed = name.trim();
    const chosenHex =
      hex ||
      recognizeColorHex(trimmed) ||
      resolveSwatchHex({ color_id: 0, color_name: trimmed });
    const payload = {
      color_name: trimmed,
      color_group: inferColorGroup(trimmed),
      color_type: "Solid",
      color_status: "Active",
    };

    const created = await apiMutation(
      ["/color"],
      ["POST"],
      [payload],
      "Could not add color."
    );
    persistColorHex(trimmed, chosenHex);
    await loadAllData();
    const newId = created?.color_id || created?.id;
    if (newId) {
      setVariantForm((prev) => ({ ...prev, color_id: String(newId) }));
    }
    setAttrFeedback({
      type: "success",
      text: `Color "${trimmed}" (${chosenHex}) has been added!`,
    });
    showToast(`Color "${trimmed}" added.`);
  };

  const handleColorNameInputChange = (value: string) => {
    setNewColorName(value);
    if (!colorHexManuallyEdited) {
      const detected = recognizeColorHex(value);
      if (detected) {
        setNewColorHex(detected);
      }
    }
  };

  const handleAddSize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSizeName.trim()) return;
    setSubmitting(true);
    setAttrFeedback(null);
    try {
      await createSizeDirect(newSizeName, newSizeCategory);
      setNewSizeName("");
    } catch (err: unknown) {
      setAttrFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to add size.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSize = (sizeId: number) => {
    const sizeItem = sizes.find((s) => s.size_id === sizeId);
    askConfirm({
      title: "Delete size",
      itemName: sizeItem ? resolveSizeLabel(sizeItem) : `Size #${sizeId}`,
      onConfirm: async () => {
        setAttrFeedback(null);
        try {
          await apiMutation(
            [`/sizes/${sizeId}`],
            ["DELETE"],
            [undefined],
            "Could not delete size. Make sure no variants use this size."
          );
          setAttrFeedback({ type: "success", text: "Size removed." });
          await loadAllData();
        } catch (err: unknown) {
          setAttrFeedback({
            type: "error",
            text: err instanceof Error ? err.message : "Failed to delete size.",
          });
        }
      },
    });
  };

  const handleAddColor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColorName.trim()) return;
    setSubmitting(true);
    setAttrFeedback(null);
    try {
      await createColorDirect(newColorName, newColorHex);
      setNewColorName("");
      setColorHexManuallyEdited(false);
    } catch (err: unknown) {
      setAttrFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to add color.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteColor = (colorId: number) => {
    const colorItem = colors.find((c) => c.color_id === colorId);
    askConfirm({
      title: "Delete color",
      itemName: colorItem?.color_name || `Color #${colorId}`,
      onConfirm: async () => {
        setAttrFeedback(null);
        try {
          await apiMutation(
            [`/color/${colorId}`],
            ["DELETE"],
            [undefined],
            "Could not delete color. Make sure no variants use this color."
          );
          setAttrFeedback({ type: "success", text: "Color removed." });
          await loadAllData();
        } catch (err: unknown) {
          setAttrFeedback({
            type: "error",
            text:
              err instanceof Error ? err.message : "Failed to delete color.",
          });
        }
      },
    });
  };

  // ================= CATEGORY CRUD HANDLERS =================
  const resetCategoryForm = () => {
    setEditingCategory(null);
    setCategoryImageMode("path");
    setCategoryForm({
      category_name: "",
      category_description: "",
      category_image: "",
    });
  };

  const openCreateCategoryModal = () => {
    resetCategoryForm();
    setCategoryModalOpen(true);
  };

  const closeCategoryModal = () => {
    setCategoryModalOpen(false);
    resetCategoryForm();
  };

  const startEditingCategory = (cat: Category) => {
    const existingImg =
      cat.category_image || customImages[`category-${cat.category_id}`] || "";
    setEditingCategory(cat);
    setCategoryImageMode(existingImg.startsWith("data:") ? "file" : "path");
    setCategoryForm({
      category_name: cat.category_name,
      category_description: cat.category_description || "",
      category_image: existingImg,
    });
  };

  // Open the Edit Category panel pre-filled with the selected category
  const openEditCategoryModal = (cat: Category) => {
    startEditingCategory(cat);
    setCategoryModalOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryForm.category_name.trim()) return;
    setSubmitting(true);
    setErrorBanner(null);
    try {
      const saved = await apiMutation(
        [
          editingCategory
            ? `/category/${editingCategory.category_id}`
            : "/category",
        ],
        editingCategory ? ["PUT", "PATCH"] : ["POST"],
        [
          {
            category_name: categoryForm.category_name.trim(),
            category_description:
              categoryForm.category_description.trim() || null,
            category_image: categoryForm.category_image.trim() || null,
          },
        ],
        "Could not save category."
      );

      const targetId = editingCategory
        ? editingCategory.category_id
        : saved?.category_id || saved?.id;

      if (targetId) {
        persistCustomImage(
          `category-${targetId}`,
          categoryForm.category_image
        );
      }

      resetCategoryForm();
      setCategoryModalOpen(false);
      showToast(editingCategory ? "Category updated." : "Category created.");
      await loadAllData();
    } catch (err: unknown) {
      setErrorBanner(
        err instanceof Error ? err.message : "Failed to save category."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCategory = (cat: Category) => {
    askConfirm({
      title: "Delete category",
      itemName: cat.category_name,
      description: "Ensure no products are assigned to it.",
      onConfirm: async () => {
        try {
          await apiMutation(
            [`/category/${cat.category_id}`],
            ["DELETE"],
            [undefined],
            "Could not delete category. Ensure no products are assigned to it."
          );
          if (editingCategory?.category_id === cat.category_id) {
            resetCategoryForm();
          }
          showToast("Category removed.");
          await loadAllData();
        } catch (err: unknown) {
          setErrorBanner(
            err instanceof Error ? err.message : "Failed to delete category."
          );
        }
      },
    });
  };

  // ================= PURCHASE ORDER (RESTOCK REQUEST) CRUD HANDLERS =================
  const todayISO = () => new Date().toISOString().split("T")[0];

  const openCreateOrderModal = () => {
    setEditingOrder(null);
    setOrderForm({
      product_id: "",
      variant_id: "",
      quantity: "",
      supplier_id: suppliers[0] ? String(suppliers[0].supplier_id) : "",
      employee_id: employees[0] ? String(employees[0].employee_id) : "",
      order_date: todayISO(),
      status: "Draft",
    });
    setOrderModalOpen(true);
  };

  // Pre-filled restock request launched from a Product (and optionally a specific variant)
  const openRestockForProduct = (prod: Product, variant?: ProductVariant) => {
    const linkedSupplier = getProductSupplierId(prod);
    const variantId = variant ? getVariantId(variant) : undefined;
    setEditingOrder(null);
    setOrderForm({
      product_id: String(prod.product_id),
      variant_id: variantId !== undefined ? String(variantId) : "",
      quantity: "",
      supplier_id:
        linkedSupplier ||
        (suppliers[0] ? String(suppliers[0].supplier_id) : ""),
      employee_id: employees[0] ? String(employees[0].employee_id) : "",
      order_date: todayISO(),
      status: "Draft",
    });
    setInspectProduct(null);
    setViewTarget(null);
    setOrderModalOpen(true);
  };

  const openEditOrderModal = (po: PurchaseOrder) => {
    setEditingOrder(po);
    const resolved = resolveOrderDisplay(po);
    setOrderForm({
      product_id: resolved.productId ? String(resolved.productId) : "",
      variant_id: resolved.variantId ? String(resolved.variantId) : "",
      quantity: resolved.qty !== null ? String(resolved.qty) : "",
      supplier_id: String(po.supplier_id || ""),
      employee_id: po.employee_id ? String(po.employee_id) : "",
      order_date: resolved.orderDate
        ? new Date(resolved.orderDate).toISOString().split("T")[0]
        : todayISO(),
      status: resolved.status || "Pending",
    });
    setOrderModalOpen(true);
  };

  const handleOrderProductChange = (val: string) => {
    const prod = products.find((pr) => String(pr.product_id) === val);
    const linkedSupplier = prod ? getProductSupplierId(prod) : "";
    setOrderForm((prev) => ({
      ...prev,
      product_id: val,
      variant_id: "",
      supplier_id: linkedSupplier || prev.supplier_id,
    }));
  };

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderForm.supplier_id || !orderForm.product_id) return;
    const qty = Number(orderForm.quantity);
    if (!qty || qty < 1) {
      setErrorBanner("Enter a restock quantity of at least 1 pc.");
      return;
    }
    setSubmitting(true);
    setErrorBanner(null);
    try {
      const id = editingOrder ? getOrderId(editingOrder) : undefined;
      const prevResolved = editingOrder
        ? resolveOrderDisplay(editingOrder)
        : undefined;
      const wasAlreadyCompleted =
        prevResolved?.status?.toLowerCase() === "completed" ||
        Boolean(prevResolved?.meta?.stockApplied);

      const prodId = Number(orderForm.product_id);
      const prodVariants = variantsByProduct.get(prodId) || [];
      const pickedVariant = orderForm.variant_id
        ? prodVariants.find(
          (v) => String(getVariantId(v)) === orderForm.variant_id
        )
        : prodVariants.length === 1
          ? prodVariants[0]
          : undefined;

      const baseFields: Record<string, unknown> = {
        supplier_id: Number(orderForm.supplier_id),
        order_date: orderForm.order_date,
        status: orderForm.status,
        ...(orderForm.employee_id
          ? { employee_id: Number(orderForm.employee_id) }
          : {}),
      };

      const fullPayload: Record<string, unknown> = {
        ...baseFields,
        order_status: orderForm.status,
        po_status: orderForm.status,
        product_id: prodId,
        quantity: qty,
        ...(pickedVariant
          ? {
            variant_id: getVariantId(pickedVariant),
            size_id: pickedVariant.size_id,
            color_id: pickedVariant.color_id,
          }
          : {}),
      };

      const statusAliasesPayload: Record<string, unknown> = {
        ...baseFields,
        order_status: orderForm.status,
        po_status: orderForm.status,
      };

      const paths = id
        ? [`/purchase-order/${id}`, `/purchase_order/${id}`]
        : ["/purchase-order", "/purchase_order"];

      const saved = await apiMutation(
        paths,
        id ? ["PUT", "PATCH"] : ["POST"],
        [fullPayload, statusAliasesPayload, baseFields],
        "Could not save restock request."
      );

      const targetOrderId =
        id ??
        saved?.purchase_order_id ??
        saved?.po_id ??
        saved?.id;

      let stockAdded = false;
      const isNowCompleted = orderForm.status.toLowerCase() === "completed";

      if (isNowCompleted && !wasAlreadyCompleted && pickedVariant) {
        const vId = getVariantId(pickedVariant);
        if (vId !== undefined) {
          const newQty = getVariantQty(pickedVariant) + qty;
          const derivedStatus =
            newQty <= 0
              ? "Out of Stock"
              : newQty <= 10
                ? "Low Stock"
                : "In Stock";

          const baseVariantPayload: Record<string, unknown> = {
            product_id: pickedVariant.product_id,
            size_id: pickedVariant.size_id,
            color_id: pickedVariant.color_id,
            variant_stock_quantity: newQty,
            variant_location: getVariantLoc(pickedVariant),
            variant_status: derivedStatus,
          };

          const fullVariantPayload: Record<string, unknown> = {
            ...baseVariantPayload,
            variant_last_restock_date: todayISO(),
          };

          await apiMutation(
            [`/product_variant/${vId}`, `/product-variant/${vId}`],
            ["PUT", "PATCH"],
            [fullVariantPayload, baseVariantPayload],
            "Restock saved, but failed to increment variant stock."
          );
          stockAdded = true;
        }
      }

      if (targetOrderId !== undefined) {
        persistOrderMeta(Number(targetOrderId), {
          product_id: prodId,
          variant_id: pickedVariant ? getVariantId(pickedVariant) : undefined,
          quantity: qty,
          order_date: orderForm.order_date,
          status: orderForm.status,
          stockApplied: wasAlreadyCompleted || stockAdded,
        });
      }

      setOrderModalOpen(false);
      if (stockAdded) {
        showToast(
          `Restock completed! Added +${qty} pcs to variant inventory.`
        );
      } else if (isNowCompleted && !pickedVariant && !wasAlreadyCompleted) {
        showToast(
          "Order marked Completed. Select a specific variant to auto-add stock."
        );
      } else {
        showToast(
          id ? "Restock request updated." : "Restock request created."
        );
      }
      await loadAllData();
    } catch (err: unknown) {
      setErrorBanner(
        err instanceof Error ? err.message : "Failed to save restock request."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteOrder = (po: PurchaseOrder) => {
    const id = getOrderId(po);
    if (!id) {
      setErrorBanner("Unable to determine Purchase Order ID for deletion.");
      return;
    }
    askConfirm({
      title: "Delete purchase order",
      itemName: `Purchase Order #${id}`,
      onConfirm: async () => {
        try {
          await apiMutation(
            [`/purchase-order/${id}`, `/purchase_order/${id}`],
            ["DELETE"],
            [undefined],
            "Could not delete purchase order."
          );
          showToast("Purchase order deleted.");
          await loadAllData();
        } catch (err: unknown) {
          setErrorBanner(
            err instanceof Error
              ? err.message
              : "Failed to delete purchase order."
          );
        }
      },
    });
  };

  // ================= SUPPLIER CRUD HANDLERS =================
  const openCreateSupplierModal = () => {
    setEditingSupplier(null);
    setSupplierForm({
      supplier_name: "",
      contact_person: "",
      supplier_contact_number: "",
      supplier_email: "",
      supplier_address: "",
      supplier_status: "Active",
    });
    setSupplierModalOpen(true);
  };

  const openEditSupplierModal = (sup: Supplier) => {
    setEditingSupplier(sup);
    setSupplierForm({
      supplier_name: sup.supplier_name || "",
      contact_person:
        sup.supplier_contact_person || sup.contact_person || "",
      supplier_contact_number: getSupplierContact(sup),
      supplier_email: getSupplierEmail(sup),
      supplier_address: getSupplierAddress(sup),
      supplier_status: sup.supplier_status || "Active",
    });
    setSupplierModalOpen(true);
  };

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierForm.supplier_name.trim()) return;
    setSubmitting(true);
    setErrorBanner(null);
    try {
      const basePayload: Record<string, unknown> = {
        supplier_name: supplierForm.supplier_name.trim(),
        supplier_contact_number:
          supplierForm.supplier_contact_number.trim() || null,
        supplier_email: supplierForm.supplier_email.trim() || null,
        supplier_address: supplierForm.supplier_address.trim() || null,
        supplier_status: supplierForm.supplier_status || "Active",
      };
      const withContactPerson: Record<string, unknown> = {
        ...basePayload,
        ...(supplierForm.contact_person.trim()
          ? {
            supplier_contact_person: supplierForm.contact_person.trim(),
            contact_person: supplierForm.contact_person.trim(),
          }
          : {}),
      };

      await apiMutation(
        [
          editingSupplier
            ? `/supplier/${editingSupplier.supplier_id}`
            : "/supplier",
        ],
        editingSupplier ? ["PUT", "PATCH"] : ["POST"],
        supplierForm.contact_person.trim()
          ? [withContactPerson, basePayload]
          : [basePayload],
        "Could not save supplier."
      );

      setSupplierModalOpen(false);
      showToast(editingSupplier ? "Supplier updated." : "Supplier added.");
      await loadAllData();
    } catch (err: unknown) {
      setErrorBanner(
        err instanceof Error ? err.message : "Failed to save supplier."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSupplier = (sup: Supplier) => {
    askConfirm({
      title: "Delete supplier",
      itemName: sup.supplier_name,
      onConfirm: async () => {
        try {
          await apiMutation(
            [`/supplier/${sup.supplier_id}`],
            ["DELETE"],
            [undefined],
            "Could not delete supplier. Ensure no purchase orders are linked to it."
          );
          showToast("Supplier removed.");
          await loadAllData();
        } catch (err: unknown) {
          setErrorBanner(
            err instanceof Error ? err.message : "Failed to delete supplier."
          );
        }
      },
    });
  };

  // ================= EMPLOYEE CRUD HANDLERS =================
  const openCreateEmployeeModal = () => {
    setEditingEmployee(null);
    setEmployeeForm({
      user_id: "",
      first_name: "",
      last_name: "",
      role: "Inventory Staff",
      email: "",
      contact_number: "",
      status: "Active",
    });
    setEmployeeModalOpen(true);
  };

  const openEditEmployeeModal = (emp: Employee) => {
    setEditingEmployee(emp);
    const full = getEmployeeFullName(emp);
    const parts = full.startsWith("Employee #") ? [] : full.split(" ");
    setEmployeeForm({
      user_id: emp.user_id ? String(emp.user_id) : "",
      first_name:
        emp.employee_first_name || emp.first_name || parts[0] || "",
      last_name:
        emp.employee_last_name ||
        emp.last_name ||
        parts.slice(1).join(" ") ||
        "",
      role: getEmployeeRole(emp),
      email: getEmployeeEmail(emp),
      contact_number: getEmployeeContact(emp),
      status: getEmployeeStatus(emp) === "Inactive" ? "Inactive" : "Active",
    });
    setEmployeeModalOpen(true);
  };

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeForm.first_name.trim()) return;
    setSubmitting(true);
    setErrorBanner(null);
    try {
      const first = employeeForm.first_name.trim();
      const last = employeeForm.last_name.trim();
      const role = employeeForm.role.trim() || "Inventory Staff";
      const email = employeeForm.email.trim();
      const contact = employeeForm.contact_number.trim();
      const status = employeeForm.status || "Active";
      const userId = employeeForm.user_id ? Number(employeeForm.user_id) : null;

      const prefixed: Record<string, unknown> = {
        employee_first_name: first,
        employee_last_name: last,
        employee_role: role,
        employee_status: status,
        ...(email ? { employee_email: email } : {}),
        ...(contact ? { employee_contact_number: contact } : {}),
        ...(userId !== null ? { user_id: userId } : {}),
      };

      const plain: Record<string, unknown> = {
        first_name: first,
        last_name: last,
        role,
        status,
        ...(email ? { email } : {}),
        ...(contact ? { contact_number: contact } : {}),
        ...(userId !== null ? { user_id: userId } : {}),
      };

      const withPosition: Record<string, unknown> = {
        employee_first_name: first,
        employee_last_name: last,
        employee_position: role,
        employee_status: status,
        ...(email ? { employee_email: email } : {}),
        ...(contact ? { employee_contact_number: contact } : {}),
        ...(userId !== null ? { user_id: userId } : {}),
      };

      await apiMutation(
        [
          editingEmployee
            ? `/employee/${editingEmployee.employee_id}`
            : "/employee",
        ],
        editingEmployee ? ["PUT", "PATCH"] : ["POST"],
        [withPosition, prefixed, plain],
        "Could not save employee."
      );

      setEmployeeModalOpen(false);
      showToast(editingEmployee ? "Employee updated." : "Employee added.");
      await loadAllData();
    } catch (err: unknown) {
      setErrorBanner(
        err instanceof Error ? err.message : "Failed to save employee."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteEmployee = (emp: Employee) => {
    askConfirm({
      title: "Delete employee",
      itemName: getEmployeeFullName(emp),
      onConfirm: async () => {
        try {
          await apiMutation(
            [`/employee/${emp.employee_id}`],
            ["DELETE"],
            [undefined],
            "Could not delete employee. Ensure no purchase orders are linked to them."
          );
          showToast("Employee removed.");
          await loadAllData();
        } catch (err: unknown) {
          setErrorBanner(
            err instanceof Error ? err.message : "Failed to delete employee."
          );
        }
      },
    });
  };

  // ----- Supplier search + location filter -----
  const supplierLocationOptions = useMemo(() => {
    const set = new Set<string>();
    suppliers.forEach((sup) =>
      getSupplierLocations(getSupplierAddress(sup)).forEach((loc) =>
        set.add(loc)
      )
    );
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [suppliers]);

  const filteredSuppliers = useMemo(() => {
    const q = supplierSearch.trim().toLowerCase().replace(/^#/, "");
    return suppliers.filter((sup) => {
      if (supplierLocation !== "all") {
        const locs = getSupplierLocations(getSupplierAddress(sup));
        if (!locs.some((l) => l.toLowerCase() === supplierLocation.toLowerCase()))
          return false;
      }
      if (!q) return true;
      const haystack = [
        sup.supplier_name,
        sup.supplier_contact_person || sup.contact_person || "",
        getSupplierEmail(sup),
        getSupplierContact(sup),
        getSupplierAddress(sup),
        String(sup.supplier_id),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [suppliers, supplierSearch, supplierLocation]);

  // ----- Employee search + role / status filters -----
  const employeeRoleFilterOptions = useMemo(() => {
    const set = new Set<string>(ROLE_OPTIONS);
    employees.forEach((emp) => set.add(getEmployeeRole(emp)));
    return Array.from(set);
  }, [employees]);

  const filteredEmployees = useMemo(() => {
    const q = employeeSearch.trim().toLowerCase().replace(/^#/, "");
    return employees.filter((emp) => {
      if (
        employeeRoleFilter !== "all" &&
        getEmployeeRole(emp) !== employeeRoleFilter
      )
        return false;
      if (
        employeeStatusFilter !== "all" &&
        getEmployeeStatus(emp).toLowerCase() !==
        employeeStatusFilter.toLowerCase()
      )
        return false;
      if (!q) return true;
      const haystack = [
        getEmployeeFullName(emp),
        getEmployeeEmail(emp),
        getEmployeeContact(emp),
        String(emp.employee_id),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [employees, employeeSearch, employeeRoleFilter, employeeStatusFilter]);

  // Registered user accounts (users table) for linking to an employee
  const userOptions: ComboboxOption[] = useMemo(
    () => [
      { value: "", label: "— No linked account —" },
      ...users.map((u) => ({
        value: String(u.id),
        label: u.username,
        sublabel: `(ID ${u.id}${u.role ? ` · ${u.role}` : ""})`,
      })),
    ],
    [users]
  );

  const getVariantLabelById = (
    variantId?: number | null,
    sizeId?: number | null,
    colorId?: number | null
  ): string => {
    let sId = sizeId ?? undefined;
    let cId = colorId ?? undefined;
    if (variantId) {
      const v = variants.find((vv) => getVariantId(vv) === variantId);
      if (v) {
        sId = v.size_id;
        cId = v.color_id;
      }
    }
    const parts = [
      sId ? resolveSizeLabel(sizeMap.get(sId)) : "",
      cId ? colorMap.get(cId)?.color_name || "" : "",
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(" · ") : "—";
  };

  // Summary metrics
  const totalUnitsInStock = useMemo(
    () => variants.reduce((acc, v) => acc + getVariantQty(v), 0),
    [variants]
  );

  const lowStockCount = useMemo(
    () =>
      variants.filter((v) => {
        const q = getVariantQty(v);
        return q > 0 && q <= 10;
      }).length,
    [variants]
  );

  const totalInventoryValue = useMemo(() => {
    return products.reduce((sum, prod) => {
      const price = Number(prod.product_price || 0);
      if (!price) return sum;
      const prodStock = (variantsByProduct.get(prod.product_id) || []).reduce(
        (s, v) => s + getVariantQty(v),
        0
      );
      return sum + price * prodStock;
    }, 0);
  }, [products, variantsByProduct]);

  // ================= STAFF RESTOCK REQUESTS (APPROVAL QUEUE) =================
  const reqStatusOf = (r: StaffRequest): ReqStatus =>
    REQ_STATUSES.find((x) => x.toLowerCase() === String(r.status ?? "").trim().toLowerCase()) ?? "Pending";

  const pendingReqCount = useMemo(
    () => staffRequests.filter((r) => reqStatusOf(r) === "Pending").length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [staffRequests]
  );

  const variantById = useMemo(() => {
    const map = new Map<number, ProductVariant>();
    variants.forEach((v) => {
      const id = getVariantId(v);
      if (id !== undefined) map.set(id, v);
    });
    return map;
  }, [variants]);

  /* who sent it: use the name the server sends, else look the id up in users / employees */
  const requesterOf = (r: StaffRequest): { name: string; role: string } => {
    const rawId = r.user_id ?? r.staff_id ?? r.requester_id ?? r.requested_by;
    const idNum = rawId !== undefined && rawId !== null && rawId !== "" ? Number(rawId) : NaN;
    const direct =
      r.staff_name || r.requester_name || r.requested_by_name || r.employee_name || r.username ||
      (typeof r.requested_by === "string" && Number.isNaN(Number(r.requested_by)) ? r.requested_by : "");
    const user = Number.isNaN(idNum) ? undefined : users.find((u) => u.id === idNum);
    const emp = Number.isNaN(idNum) ? undefined : employees.find((e) => e.user_id === idNum);
    const empName = emp
      ? [emp.employee_first_name ?? emp.first_name, emp.employee_last_name ?? emp.last_name].filter(Boolean).join(" ") ||
        emp.employee_name || emp.employee_full_name || ""
      : "";
    return {
      name: direct || empName || user?.username || (Number.isNaN(idNum) ? "Unknown staff" : `Staff #${idNum}`),
      role: emp?.employee_role || emp?.role || emp?.position || emp?.employee_position || user?.role || "Staff",
    };
  };

  /* the logged-in manager, read from the login token (used when approving / declining) */
  const currentManager = (): { id: number | null; name: string; employeeId: number | null } => {
    let payload: Record<string, unknown> | null = null;
    try {
      const part = (getAccessToken() ?? "").split(".")[1];
      if (part) {
        const bin = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
        payload = JSON.parse(
          decodeURIComponent(Array.from(bin).map((c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0")).join(""))
        );
      }
    } catch {
      payload = null;
    }
    const rawId = payload?.sub ?? payload?.id ?? payload?.user_id ?? payload?.userId;
    const idNum = rawId !== undefined && rawId !== null && rawId !== "" ? Number(rawId) : NaN;
    const id = Number.isNaN(idNum) ? null : idNum;
    const emp = id === null ? undefined : employees.find((e) => e.user_id === id);
    const user = id === null ? undefined : users.find((u) => u.id === id);
    const tokenName = typeof payload?.username === "string" ? payload.username : "";
    return {
      id,
      name: (emp ? getEmployeeFullName(emp) : "") || user?.username || tokenName || "Manager",
      employeeId: emp ? emp.employee_id : null,
    };
  };

  /* who approved / declined it: the server's answer first, then a lookup, then this browser's note */
  const handledByOf = (r: StaffRequest): string => {
    const direct =
      r.handled_by_name || r.approved_by_name || r.manager_name ||
      (typeof r.handled_by === "string" && Number.isNaN(Number(r.handled_by)) ? r.handled_by : "");
    if (direct) return direct;
    const rawId = r.handled_by ?? r.approved_by ?? r.manager_id;
    const id = rawId !== undefined && rawId !== null && rawId !== "" ? Number(rawId) : NaN;
    if (!Number.isNaN(id)) {
      const emp = employees.find((e) => e.user_id === id);
      if (emp) return getEmployeeFullName(emp);
      const u = users.find((x) => x.id === id);
      if (u) return u.username;
    }
    return reqHandlers[r.request_id] || "";
  };

  const requestRows = useMemo(() => {
    const q = reqSearch.trim().toLowerCase();
    const rank: Record<ReqStatus, number> = { Pending: 0, Approved: 1, Ordered: 2, Declined: 3 };
    return staffRequests
      .map((r) => {
        const variant = variantById.get(r.variant_id);
        const prod = variant ? products.find((p) => p.product_id === variant.product_id) : undefined;
        const color = variant ? colorMap.get(variant.color_id) : undefined;
        const size = variant ? sizeMap.get(variant.size_id) : undefined;
        const who = requesterOf(r);
        return { r, variant, prod, color, size, who, status: reqStatusOf(r) };
      })
      .filter((x) => reqFilter === "all" || x.status === reqFilter)
      .filter((x) => {
        if (!q) return true;
        const hay = `${x.prod?.product_name ?? ""} ${x.prod?.product_brand ?? ""} ${x.color?.color_name ?? ""} ${x.who.name} ${x.r.note ?? ""}`.toLowerCase();
        return hay.includes(q);
      })
      .sort(
        (a, b) =>
          rank[a.status] - rank[b.status] ||
          new Date(b.r.created_at ?? 0).getTime() - new Date(a.r.created_at ?? 0).getTime()
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staffRequests, variantById, products, colorMap, sizeMap, users, employees, reqFilter, reqSearch]);

  const updateRequest = async (r: StaffRequest, status: ReqStatus, managerNote?: string) => {
    setReqBusyId(r.request_id);
    const note = managerNote?.trim() || null;
    const me = currentManager();
    try {
      await apiMutation(
        [`${RESTOCK_REQUEST_PATH}/${r.request_id}`],
        ["PATCH", "PUT"],
        [
          ...(me.id !== null ? [{ status, manager_note: note, handled_by: me.id }] : []),
          { status, manager_note: note },
          { status },
        ],
        "Could not update the request."
      );
      if (status !== "Pending") {
        setReqHandlers((prev) => {
          const next = { ...prev, [r.request_id]: me.name };
          try {
            localStorage.setItem("clothrack_request_handlers", JSON.stringify(next));
          } catch {
            /* ignore */
          }
          return next;
        });
      }
      setStaffRequests((prev) =>
        prev.map((x) =>
          x.request_id === r.request_id ? { ...x, status, manager_note: note ?? x.manager_note ?? null } : x
        )
      );
      setDeclineFor(null);
      setDeclineNote("");
      showToast(`Request ${status.toLowerCase()}.`);
      loadStaffRequests();
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : "Could not update the request.");
    } finally {
      setReqBusyId(null);
    }
  };

  /* approved request -> pre-filled purchase order with the quantity staff asked for */
  const createOrderFromRequest = (r: StaffRequest, prod: Product, variant: ProductVariant) => {
    const me = currentManager();
    openRestockForProduct(prod, variant);
    setOrderForm((prev) => ({
      ...prev,
      quantity: String(r.quantity_requested ?? ""),
      // "Handled by" = the manager creating this order (blank if they have no employee record, never someone else)
      employee_id: me.employeeId !== null ? String(me.employeeId) : "",
    }));
  };

  /* Purchase Orders and Staff Requests share one navbar tab */
  const orderSwitch = (
    <div className="mb-5 inline-flex items-center rounded-full border border-[#E6DDD0] bg-white p-0.5">
      {([["orders", "Purchase Orders"], ["requests", "Staff Requests"]] as const).map(([key, label]) => (
        <button
          key={key}
          onClick={() => setActiveTab(key)}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium cursor-pointer ${activeTab === key ? "bg-[#264653] text-white" : "text-[#6B6056] hover:text-[#1F1A14]"}`}
        >
          {label}
          {key === "requests" && pendingReqCount > 0 && (
            <span className="grid h-4 min-w-4 place-items-center rounded-full bg-[#E76F51] px-1 text-[10px] font-bold text-white">
              {pendingReqCount}
            </span>
          )}
        </button>
      ))}
    </div>
  );

  const leftTabs: { key: TabKey; label: string }[] = [
    { key: "overview", label: "Overview" },
    { key: "categories", label: "Categories" },
    { key: "products", label: "Products & Racks" },
  ];

  const rightTabs: { key: TabKey; label: string }[] = [
    { key: "orders", label: "Purchase Orders" },
    { key: "suppliers", label: "Suppliers" },
    { key: "employees", label: "Employees" },
  ];

  const handleSaveVideos = (e: React.FormEvent) => {
    e.preventDefault();
    setStoreVideos(videoDrafts);
    setBrokenVideoIds({});
    setActiveVideoIndex(0);
    try {
      localStorage.setItem(
        "clothrack_store_videos",
        JSON.stringify(videoDrafts)
      );
    } catch {
      // ignore
    }
    setVideoModalOpen(false);
    showToast("Store video reels updated.");
  };

  const renderViewDetails = () => {
    if (!viewTarget) return null;
    const close = () => setViewTarget(null);

    if (viewTarget.kind === "category") {
      const cat = viewTarget.item;
      const count = products.filter((pr) => pr.category_id === cat.category_id).length;
      const thumb =
        cat.category_image || customImages[`category-${cat.category_id}`] || "";
      return (
        <DetailsModal
          title={cat.category_name}
          subtitle={`Category #${cat.category_id}`}
          record={cat}
          onClose={close}
          rows={[
            { label: "Category Name", value: cat.category_name },
            {
              label: "Description / Rack Zone",
              value: cat.category_description || <span className="text-[#7A6F64]">—</span>,
            },
            {
              label: "Thumbnail",
              value: thumb ? (
                <div className="space-y-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={thumb}
                    alt={cat.category_name}
                    className="w-20 h-20 object-contain rounded-xl border border-[#E6DDD0] bg-[#F6F5F0]"
                  />
                  <p className="text-[11px] text-[#7A6F64] break-all">{thumb}</p>
                </div>
              ) : (
                <span className="text-[#7A6F64]">No thumbnail linked</span>
              ),
            },
            { label: "Total Products", value: `${count}` },
          ]}
          footer={
            <>
              <button
                onClick={() => {
                  close();
                  handleSelectCategoryToProducts(cat.category_id);
                }}
                className="px-4 py-2 rounded-full text-xs font-medium bg-[#FFFFFF] border border-[#D9CFC0] text-[#3D342B] hover:border-[#2A9D8F] cursor-pointer"
              >
                Browse Products
              </button>
              <button
                onClick={() => {
                  close();
                  openEditCategoryModal(cat);
                }}
                className="px-4 py-2 rounded-full text-xs font-medium bg-[#FFE22E] text-[#0C0A07] hover:bg-[#FFF06B] cursor-pointer"
              >
                Edit Category
              </button>
            </>
          }
        />
      );
    }

    if (viewTarget.kind === "variant") {
      const v = viewTarget.item;
      const prod = products.find((pr) => pr.product_id === v.product_id);
      const sz = sizeMap.get(v.size_id);
      const c = colorMap.get(v.color_id);
      const qty = getVariantQty(v);
      const badge = getStockBadge(qty);
      return (
        <DetailsModal
          title={`${prod?.product_name || "Product"} · ${resolveSizeLabel(sz)}`}
          subtitle={`Variant${getVariantId(v) ? ` #${getVariantId(v)}` : ""}`}
          record={v}
          onClose={close}
          rows={[
            { label: "Product", value: prod?.product_name || `#${v.product_id}` },
            { label: "Size", value: resolveSizeLabel(sz) },
            {
              label: "Color",
              value: (
                <span className="inline-flex items-center gap-2">
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/20"
                    style={{ backgroundColor: resolveSwatchHex(c) }}
                  />
                  {c?.color_name || "—"}
                </span>
              ),
            },
            { label: "Shelf / Rack", value: getVariantLoc(v) },
            { label: "Stock", value: `${qty} pcs` },
            {
              label: "Stock Status",
              value: (
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badge.classes}`}>
                  {badge.label}
                </span>
              ),
            },
            { label: "Last Restock", value: formatDateOnly(v.variant_last_restock_date) },
          ]}
          footer={
            <>
              {prod && (
                <button
                  onClick={() => openRestockForProduct(prod, v)}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-full text-xs font-medium bg-[#E3F3F0] text-[#1F7A6F] border border-[#BFE3DE] hover:bg-[#DDEFEC] cursor-pointer"
                >
                  <PackagePlus className="w-3.5 h-3.5" />
                  Restock
                </button>
              )}
              <button
                onClick={() => {
                  close();
                  setInspectProduct(null);
                  openEditVariantModal(v);
                }}
                className="px-4 py-2 rounded-full text-xs font-medium bg-[#FFE22E] text-[#0C0A07] hover:bg-[#FFF06B] cursor-pointer"
              >
                Edit Variant
              </button>
            </>
          }
        />
      );
    }

    if (viewTarget.kind === "order") {
      const po = viewTarget.item;
      const resolved = resolveOrderDisplay(po);
      const id = resolved.id;
      const prod = products.find((pr) => pr.product_id === resolved.productId);
      const sup = suppliers.find((sp) => sp.supplier_id === po.supplier_id);
      const emp = employees.find((em) => em.employee_id === po.employee_id);
      const qty = resolved.qty;
      return (
        <DetailsModal
          title={`Purchase Order${id ? ` #${id}` : ""}`}
          subtitle="Restock request"
          record={po}
          onClose={close}
          rows={[
            { label: "Product", value: prod?.product_name || (resolved.productId ? `#${resolved.productId}` : "—") },
            { label: "Variant", value: getVariantLabelById(resolved.variantId, po.size_id, po.color_id) },
            { label: "Quantity", value: qty !== null ? `${qty} pcs` : "—" },
            {
              label: "Supplier",
              value: sup ? (
                <button
                  type="button"
                  onClick={() => setViewTarget({ kind: "supplier", item: sup })}
                  className="font-semibold text-[#1F7A6F] hover:underline cursor-pointer"
                >
                  {sup.supplier_name}
                </button>
              ) : (
                `Supplier #${po.supplier_id}`
              ),
            },
            { label: "Handled By", value: emp ? getEmployeeFullName(emp) : "—" },
            { label: "Order Date", value: formatDateOnly(resolved.orderDate) },
            {
              label: "Status",
              value: (
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${getOrderStatusClasses(resolved.status)}`}>
                  {resolved.status}
                </span>
              ),
            },
          ]}
          footer={
            <button
              onClick={() => {
                close();
                openEditOrderModal(po);
              }}
              className="px-4 py-2 rounded-full text-xs font-medium bg-[#FFE22E] text-[#0C0A07] hover:bg-[#FFF06B] cursor-pointer"
            >
              Edit Request
            </button>
          }
        />
      );
    }

    if (viewTarget.kind === "supplier") {
      const sup = viewTarget.item;
      const linked = products.filter(
        (pr) => getProductSupplierId(pr) === String(sup.supplier_id)
      );
      return (
        <DetailsModal
          title={sup.supplier_name}
          subtitle={`Supplier #${sup.supplier_id}`}
          record={sup}
          onClose={close}
          rows={[
            { label: "Contact Person", value: sup.supplier_contact_person || sup.contact_person || "—" },
            { label: "Contact Number", value: getSupplierContact(sup) || "—" },
            { label: "Email", value: getSupplierEmail(sup) || "—" },
            { label: "Address", value: getSupplierAddress(sup) || "—" },
            { label: "Status", value: sup.supplier_status || "Active" },
          ]}
          footer={
            <button
              onClick={() => {
                close();
                openEditSupplierModal(sup);
              }}
              className="px-4 py-2 rounded-full text-xs font-medium bg-[#FFE22E] text-[#0C0A07] hover:bg-[#FFF06B] cursor-pointer"
            >
              Edit Supplier
            </button>
          }
        >
          <p className="mt-4 mb-1 text-xs font-bold uppercase tracking-wider text-[#6B6056]">
            Linked Products ({linked.length})
          </p>
          <div className="max-h-40 overflow-y-auto divide-y divide-[#EFE8DC] border border-[#EFE8DC] rounded-2xl px-3">
            {linked.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#7A6F64]">
                No products linked to this supplier yet.
              </p>
            ) : (
              linked.map((pr) => (
                <div key={pr.product_id} className="py-2 flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium text-[#1F1A14] truncate">{pr.product_name}</span>
                  <button
                    onClick={() => openRestockForProduct(pr)}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#E3F3F0] text-[#1F7A6F] border border-[#BFE3DE] hover:bg-[#DDEFEC] cursor-pointer shrink-0"
                  >
                    <PackagePlus className="w-2.5 h-2.5" />
                    Restock
                  </button>
                </div>
              ))
            )}
          </div>
        </DetailsModal>
      );
    }

    const emp = viewTarget.item;
    const linkedUser = users.find((u) => u.id === emp.user_id);
    return (
      <DetailsModal
        title={getEmployeeFullName(emp)}
        subtitle={`Employee #${emp.employee_id}`}
        record={emp}
        onClose={close}
        rows={[
          { label: "Role / Position", value: getEmployeeRole(emp) },
          { label: "Email", value: getEmployeeEmail(emp) || "—" },
          { label: "Contact Number", value: getEmployeeContact(emp) || "—" },
          { label: "Status", value: getEmployeeStatus(emp) },
          {
            label: "Linked User",
            value: linkedUser
              ? `${linkedUser.username} (ID ${linkedUser.id})`
              : emp.user_id
                ? `User #${emp.user_id}`
                : "—",
          },
        ]}
        footer={
          <button
            onClick={() => {
              close();
              openEditEmployeeModal(emp);
            }}
            className="px-4 py-2 rounded-full text-xs font-medium bg-[#FFE22E] text-[#0C0A07] hover:bg-[#FFF06B] cursor-pointer"
          >
            Edit Employee
          </button>
        }
      />
    );
  };

  // Shared Uniqlo-style category grid (Overview section + Categories tab)
  const renderCategoryGrid = (withActions = false) => (
    <>
      {categories.length === 0 ? (
        <div className="py-16 text-center space-y-2">
          <p className="text-base font-semibold text-[#1F1A14]">
            No categories yet
          </p>
          <p className="text-sm text-[#6B6056]">
            {withActions
              ? "Use the New Category button to add your first clothing category."
              : "Open the Categories tab to add your first clothing category."}
          </p>
        </div>
      ) : (
        /* 6 per row on desktop; an incomplete last row is centered automatically */
        <div className="mt-8 flex flex-wrap justify-center gap-y-8">
          {categories.map((cat) => {
            const catProducts = products.filter(
              (p) => p.category_id === cat.category_id
            );
            const dedicatedCatImg =
              cat.category_image ||
              customImages[`category-${cat.category_id}`] ||
              "";
            const sampleProdWithImg = catProducts.find(
              (p) => p.product_image || customImages[`product-${p.product_id}`]
            );
            const fallbackProdImg = sampleProdWithImg
              ? sampleProdWithImg.product_image ||
              customImages[`product-${sampleProdWithImg.product_id}`]
              : "";
            const thumbImg = dedicatedCatImg || fallbackProdImg;

            return (
              <div
                key={cat.category_id}
                className="group w-1/2 sm:w-1/3 md:w-1/4 lg:w-1/6 px-2.5 flex flex-col items-center"
              >
                {/* Small Uniqlo-style tile: image fills the frame, no border or padding */}
                <div className="relative w-full max-w-[104px]">
                  {/* Hover actions (always visible on touch screens) */}
                  <div className="absolute top-1 right-1 z-10 flex flex-col gap-1 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => setViewTarget({ kind: "category", item: cat })}
                      title="View Details"
                      className="p-1.5 rounded-full bg-white/95 border border-[#E6DDD0] text-[#5A5047] hover:text-[#1F7A6F] shadow-2xs cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                    </button>
                    {withActions && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditCategoryModal(cat)}
                          title="Edit Category"
                          className="p-1.5 rounded-full bg-white/95 border border-[#E6DDD0] text-[#5A5047] hover:text-[#1F7A6F] shadow-2xs cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCategory(cat)}
                          title="Delete Category"
                          className="p-1.5 rounded-full bg-white/95 border border-[#E6DDD0] text-[#5A5047] hover:text-[#C4532F] shadow-2xs cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectCategoryToProducts(cat.category_id)}
                    className="block w-full aspect-square overflow-hidden focus:outline-none cursor-pointer"
                  >
                    {thumbImg ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={thumbImg}
                        alt={cat.category_name}
                        className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full bg-[#F6F5F0] flex items-center justify-center">
                        <Package className="w-7 h-7 text-[#7A6F64] group-hover:text-[#1F7A6F] transition-colors" />
                      </div>
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectCategoryToProducts(cat.category_id)}
                  className="mt-2.5 max-w-[130px] text-center text-xs font-medium text-[#1F1A14] group-hover:text-[#1F7A6F] transition-colors line-clamp-2 cursor-pointer focus:outline-none"
                >
                  {cat.category_name}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </>
  );

  // Table view for categories (toggle on the Categories tab)
  const renderCategoryTable = () => (
    <div className="mt-8 bg-white/60 backdrop-blur-xl border border-white/70 rounded-2xl overflow-x-auto shadow-[0_8px_30px_rgba(31,26,20,0.06),inset_0_1px_0_rgba(255,255,255,0.8)]">
      <table className="w-full text-left border-collapse text-sm">
        <thead>
          <tr className="border-b border-[#EFE8DC] text-xs uppercase text-[#6B6056]">
            <th className="py-3.5 px-4">ID</th>
            <th className="py-3.5 px-4">Category</th>
            <th className="py-3.5 px-4">Description / Rack Zone</th>
            <th className="py-3.5 px-4 text-right">Products</th>
            <TimestampHeaders />
            <th className="py-3.5 px-4 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#EFE8DC]">
          {categories.map((cat) => {
            const catProducts = products.filter(
              (p) => p.category_id === cat.category_id
            );
            const sampleProd = catProducts.find(
              (p) => p.product_image || customImages[`product-${p.product_id}`]
            );
            const thumb =
              cat.category_image ||
              customImages[`category-${cat.category_id}`] ||
              (sampleProd
                ? sampleProd.product_image ||
                customImages[`product-${sampleProd.product_id}`]
                : "") ||
              "";
            return (
              <tr
                key={cat.category_id}
                onClick={() => setViewTarget({ kind: "category", item: cat })}
                className="hover:bg-[#FAF6F0] cursor-pointer"
              >
                <td className="py-3.5 px-4 font-semibold text-[#6B6056]">
                  #{cat.category_id}
                </td>
                <td className="py-3.5 px-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#F6F5F0] border border-[#EFE8DC] flex items-center justify-center shrink-0">
                      {thumb ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={thumb}
                          alt={cat.category_name}
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <Package className="w-4 h-4 text-[#7A6F64]" />
                      )}
                    </div>
                    <span className="font-bold text-[#1F1A14]">
                      {cat.category_name}
                    </span>
                  </div>
                </td>
                <td className="py-3.5 px-4 text-[#6B6056]">
                  {cat.category_description || "—"}
                </td>
                <td className="py-3.5 px-4 text-right font-bold text-[#1F7A6F]">
                  {catProducts.length}
                </td>
                <TimestampCells record={cat} />
                <td
                  className="py-3.5 px-4 text-right whitespace-nowrap"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    onClick={() => setViewTarget({ kind: "category", item: cat })}
                    title="View Details"
                    className="p-1.5 text-[#5A5047] hover:text-[#1F1A14] cursor-pointer"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => openEditCategoryModal(cat)}
                    title="Edit Category"
                    className="p-1.5 text-[#5A5047] hover:text-[#1F7A6F] cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDeleteCategory(cat)}
                    title="Delete Category"
                    className="p-1.5 text-[#5A5047] hover:text-[#C4532F] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <div
      className={`cr-root relative isolate flex flex-col min-h-screen bg-[#F4EDE4] text-[#1F1A14] ${dmSans.className}`}
    >
      <style>{`
        .cr-root h1,
        .cr-root h2 {
          font-family: ${plusJakartaSans.style.fontFamily}, sans-serif;
          font-weight: 800;
          letter-spacing: -0.025em;
        }
      `}</style>
      {/* Soft glow behind the glass panels */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-32 left-1/4 h-[560px] w-[560px] rounded-full bg-[#FFE22E]/35 blur-[130px]" />
        <div className="absolute top-1/3 -right-40 h-[520px] w-[520px] rounded-full bg-[#2A9D8F]/20 blur-[130px]" />
        <div className="absolute -bottom-40 -left-32 h-[480px] w-[480px] rounded-full bg-[#EAB308]/20 blur-[120px]" />
      </div>
      {/* Reusable Navbar Markup (Transparent over Overview Video, Sticky Cream on other tabs) */}
      {(() => {
        const isOverview = activeTab === "overview";
        const navbarContent = (
          <header
            className={
              isOverview
                ? "relative z-40 overflow-visible bg-[#FFFDF5]/85 backdrop-blur-xl backdrop-saturate-150 border-b border-[#EDE3CC] shadow-[0_1px_0_rgba(42,157,143,0.35)]"
                : "sticky top-0 z-40 overflow-visible bg-[#FFFDF5]/85 backdrop-blur-xl backdrop-saturate-150 border-b border-[#EDE3CC] shadow-[0_1px_0_rgba(42,157,143,0.35)]"
            }
          >
            <div className="max-w-[1440px] mx-auto px-4 sm:px-8 h-16 grid grid-cols-[auto_1fr_auto] items-center gap-4">
              {/* Logo: fixed-size slot keeps the navbar at h-16, while the image
                  floats out of that slot so it can be as big as you want.
                  Resize it by changing the h-* classes on the <img>. */}
              <button
                onClick={() => setActiveTab("overview")}
                className="relative h-16 w-24 sm:w-32 flex items-center cursor-pointer focus:outline-none"
                title="CloThRACK Manager Dashboard"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/logo.svg"
                  alt="CloThRACK"
                  className="absolute left-0 top-1/2 -translate-y-1/2 h-11 sm:h-12 w-auto max-w-none object-contain pointer-events-none select-none"
                />
              </button>

              {/* All tabs in one pill, centered (same button styling across all tabs) */}
              <nav className="hidden lg:flex justify-self-center items-center bg-[#F8F1E3]/95 backdrop-blur-md border border-[#E8DCC4] rounded-full p-1 shadow-xs">
                {[...leftTabs, ...rightTabs].map((tab) => {
                  const active = activeTab === tab.key || (tab.key === "orders" && activeTab === "requests");
                  return (
                    <button
                      key={tab.key}
                      onClick={() => setActiveTab(tab.key)}
                      className={`px-3 xl:px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-all cursor-pointer ${active
                        ? "bg-[#264653] text-white shadow-xs"
                        : "text-[#3D342B] hover:text-[#1F1A14] hover:bg-[#FFE22E]/25"
                        }`}
                    >
                      {tab.label}
                      {tab.key === "orders" && pendingReqCount > 0 && (
                        <span className="ml-1.5 inline-grid h-4 min-w-4 place-items-center rounded-full bg-[#E76F51] px-1 text-[10px] font-bold text-white">
                          {pendingReqCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              {/* Logout */}
              <button
                onClick={handleLogout}
                className="col-start-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium bg-[#FDE8E4] text-[#C4532F] border border-[#F5C6BD] hover:bg-[#FAD6CF] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>
            </div>

            {/* Tablet/Mobile tabs (all six, scrollable) */}
            <div className="flex lg:hidden items-center gap-1.5 overflow-x-auto px-4 pb-2.5">
              {[...leftTabs, ...rightTabs].map((tab) => {
                const active = activeTab === tab.key || (tab.key === "orders" && activeTab === "requests");
                return (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap border transition-colors cursor-pointer ${active
                      ? "bg-[#264653] text-white border-[#264653]"
                      : "bg-[#F8F1E3]/95 text-[#3D342B] border-[#E8DCC4] hover:bg-[#FFE22E]/25 hover:text-[#1F1A14]"
                      }`}
                  >
                    {tab.label}
                    {tab.key === "orders" && pendingReqCount > 0 && (
                        <span className="ml-1.5 inline-grid h-4 min-w-4 place-items-center rounded-full bg-[#E76F51] px-1 text-[10px] font-bold text-white">
                          {pendingReqCount}
                        </span>
                      )}
                  </button>
                );
              })}
            </div>
          </header>
        );

        if (!isOverview) {
          return (
            <>
              {navbarContent}
              {/* Alerts / Toasts */}
              {(errorBanner || toastMsg) && (
                <div className="max-w-[1440px] mx-auto px-4 sm:px-8 pt-3">
                  {errorBanner && (
                    <div className="mb-2 px-4 py-2.5 rounded-xl bg-[#FDE8E4] border border-[#F5C6BD] text-[#B42318] text-sm flex items-center justify-between">
                      <span>{errorBanner}</span>
                      <button
                        onClick={() => setErrorBanner(null)}
                        className="p-1 hover:opacity-75 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                  {toastMsg && (
                    <div className="mb-2 px-4 py-2.5 rounded-xl bg-[#DCFCE7] border border-[#BBF7D0] text-[#166534] text-sm flex items-center justify-between">
                      <span>{toastMsg}</span>
                      <button
                        onClick={() => setToastMsg(null)}
                        className="p-1 hover:opacity-75 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          );
        }

        /* ================= OVERVIEW TAB: SCROLLABLE HERO + CREAM STAT CARDS + FLOOR SNAPSHOT ================= */
        const attentionVariants = variants
          .filter((v) => getVariantQty(v) <= 10)
          .slice(0, 5);
        const recentOrders = orders.slice(0, 5);

        return (
          <div className="w-full">
            {/* Zero-height sticky slot: navbar overlays the hero and stays pinned on scroll */}
            <div className="sticky top-0 z-40 h-0">
              {navbarContent}
              {(errorBanner || toastMsg) && (
                <div className="relative z-30 max-w-[1440px] w-full mx-auto px-4 sm:px-8 pt-2">
                  {errorBanner && (
                    <div className="px-4 py-2 rounded-xl bg-[#FDE8E4]/95 border border-[#F5C6BD] text-[#B42318] text-xs sm:text-sm flex items-center justify-between shadow-sm">
                      <span>{errorBanner}</span>
                      <button
                        onClick={() => setErrorBanner(null)}
                        className="p-1 hover:opacity-75 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                  {toastMsg && (
                    <div className="px-4 py-2 rounded-xl bg-[#DCFCE7]/95 border border-[#BBF7D0] text-[#166534] text-xs sm:text-sm flex items-center justify-between shadow-sm">
                      <span>{toastMsg}</span>
                      <button
                        onClick={() => setToastMsg(null)}
                        className="p-1 hover:opacity-75 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              )}

            </div>

            <section className="relative isolate w-full min-h-[100svh] bg-[#0F181C] flex flex-col justify-between">
              {/* Full-Viewport Background Video */}
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                {storeVideos.map((vid, idx) => {
                  const isActive = idx === activeVideoIndex;
                  const isBroken = Boolean(brokenVideoIds[vid.id]);
                  return (
                    <div
                      key={vid.id}
                      className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${isActive ? "opacity-100 z-10" : "opacity-0 z-0"
                        }`}
                    >
                      {!isBroken && vid.src ? (
                        <>
                          <video
                            ref={(el) => {
                              videoRefs.current[idx] = el;
                            }}
                            src={vid.src}
                            muted
                            playsInline
                            preload="auto"
                            onTimeUpdate={(e) => {
                              if (!isActive || transitioningRef.current) return;
                              const el = e.currentTarget;
                              if (
                                el.duration &&
                                el.duration > 1.5 &&
                                el.duration - el.currentTime <= 1.0
                              ) {
                                transitioningRef.current = true;
                                setActiveVideoIndex(
                                  (prev) => (prev + 1) % storeVideos.length
                                );
                              }
                            }}
                            onEnded={() => {
                              if (!isActive || transitioningRef.current) return;
                              transitioningRef.current = true;
                              setActiveVideoIndex(
                                (prev) => (prev + 1) % storeVideos.length
                              );
                            }}
                            onError={() => {
                              setBrokenVideoIds((prev) => ({
                                ...prev,
                                [vid.id]: true,
                              }));
                              if (isActive && !transitioningRef.current) {
                                transitioningRef.current = true;
                                setTimeout(() => {
                                  setActiveVideoIndex(
                                    (prev) => (prev + 1) % storeVideos.length
                                  );
                                }, 4000);
                              }
                            }}
                            className="w-full h-full object-cover opacity-45 brightness-[0.95] contrast-[1.08] saturate-[1.05] sepia-[0.18]"
                          />
                          <div className="pointer-events-none absolute inset-0 bg-[#2A9D8F]/12 mix-blend-soft-light" />
                        </>
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#2A9D8F]/35 via-[#0C0A07] to-[#FFE22E]/25 text-white">
                          <Film className="w-10 h-10 text-[#F4EDE4]/85 mb-2" />
                          <span className="text-sm font-bold">
                            Video 0{vid.id} not found at public{vid.src}
                          </span>
                          <span className="text-xs text-white/75 mt-1">
                            Place {vid.src.replace("/", "")} in your public/ folder
                            or click Customize Videos
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Multi-Edge Gradient Scrims + Radial Vignette */}
                <div className="absolute inset-0 z-20 bg-gradient-to-b from-[#0C0A07]/75 via-[#0C0A07]/20 to-[#0C0A07]/85" />
                <div className="absolute inset-0 z-20 bg-[radial-gradient(ellipse_at_center,transparent_22%,rgba(12,10,7,0.86)_100%)]" />
              </div>

              {/* Middle Hero Content: Welcome Headline Lowered Slightly + Description Above Summary Cards */}
              <div className="relative z-30 flex-1 min-h-0 max-w-[1440px] w-full mx-auto px-4 sm:px-8 pt-32 sm:pt-36 lg:pt-[7.5rem] pb-5 sm:pb-6 flex flex-col justify-between gap-6">
                {/* TOP ROW: Upper-Left Eyebrow + Welcome Headline | Upper-Right Customize Videos + Refresh */}
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                  <div className="max-w-xl space-y-2.5">
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-semibold bg-[#FEF3C7]/95 border border-[#FDE68A] text-[#92400E] shadow-xs">
                      CloThRACK Floor &amp; Stock Control
                    </span>
                    <h1 className="text-2xl sm:text-4xl font-bold text-white leading-tight drop-shadow-sm">
                      <span className="text-[#FFE22E]">Welcome back</span> to
                      Store Inventory Overview
                    </h1>
                  </div>

                  <div className="flex items-center gap-2 self-start shrink-0">
                    <button
                      onClick={() => {
                        setVideoDrafts(storeVideos);
                        setVideoModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FFFDF5]/95 backdrop-blur-xs border border-[#EDE3CC] text-xs sm:text-sm font-medium text-[#1F1A14] hover:bg-[#FFFDF5] transition-colors cursor-pointer shadow-xs"
                    >
                      <Video className="w-3.5 h-3.5 text-[#1F7A6F]" />
                      <span>Customize Videos</span>
                    </button>

                    <RefreshIconButton
                      onClick={loadAllData}
                      loading={loading}
                      tone="hero"
                    />
                  </div>
                </div>

                {/* BOTTOM ROW: Lower-Left Description + Lower-Right CTA Above the 4 Summary Cards */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
                  <p className="max-w-xl text-xs sm:text-base text-white/95 leading-relaxed drop-shadow-xs">
                    Monitor mapped rack locations, track color and size
                    availability across categories, and keep restock orders
                    organized in real time.
                  </p>

                  <button
                    onClick={() => setActiveTab("products")}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FFE22E] text-[#0C0A07] text-xs sm:text-sm font-semibold hover:bg-[#FFF06B] shadow-md transition-colors cursor-pointer self-start md:self-end shrink-0"
                  >
                    <span>Browse Products &amp; Racks</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Bottom: 4 Warm Cream Summary Stat Cards Lifted Higher */}
              <div className="relative z-30 shrink-0 max-w-[1440px] w-full mx-auto px-4 sm:px-8 pb-12 sm:pb-16">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
                  <div
                    onClick={() => setActiveTab("products")}
                    className="min-h-[136px] sm:min-h-[160px] bg-[#F8F1E3]/95 backdrop-blur-xl border border-[#E8DCC4] rounded-2xl p-4 sm:p-6 flex flex-col justify-between hover:border-[#2A9D8F] transition-colors cursor-pointer shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-[#6B6056]">
                        Total Products
                      </span>
                      <Package className="w-4 h-4 text-[#1F7A6F]" />
                    </div>
                    <p className="text-2xl sm:text-3xl font-bold text-[#1F1A14] my-2">
                      {products.length}
                    </p>
                    <div>
                      <span className="inline-block px-3 py-1 rounded-full text-[11px] sm:text-xs font-medium bg-[#E3F3F0] text-[#1F7A6F]">
                        {categories.length} Categories
                      </span>
                    </div>
                  </div>

                  <div
                    onClick={() => setActiveTab("products")}
                    className="min-h-[136px] sm:min-h-[160px] bg-[#F8F1E3]/95 backdrop-blur-xl border border-[#E8DCC4] rounded-2xl p-4 sm:p-6 flex flex-col justify-between hover:border-[#2A9D8F] transition-colors cursor-pointer shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-[#6B6056]">
                        Units on Racks
                      </span>
                      <Layers className="w-4 h-4 text-[#1F7A6F]" />
                    </div>
                    <p className="text-2xl sm:text-3xl font-bold text-[#1F1A14] my-2">
                      {totalUnitsInStock}
                    </p>
                    <div>
                      <span className="inline-block px-3 py-1 rounded-full text-[11px] sm:text-xs font-medium bg-[#E3F3F0] text-[#1F7A6F]">
                        {variants.length} Mapped Variants
                      </span>
                    </div>
                  </div>

                  <div className="min-h-[136px] sm:min-h-[160px] bg-[#F8F1E3]/95 backdrop-blur-xl border border-[#E8DCC4] rounded-2xl p-4 sm:p-6 flex flex-col justify-between shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-[#6B6056]">
                        Stock Valuation
                      </span>
                      <Tag className="w-4 h-4 text-[#B45309]" />
                    </div>
                    <p className="text-2xl sm:text-3xl font-bold text-[#1F1A14] my-2">
                      ₱
                      {totalInventoryValue.toLocaleString("en-PH", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </p>
                    <div>
                      <span className="inline-block px-3 py-1 rounded-full text-[11px] sm:text-xs font-medium bg-[#FEF3C7] text-[#92400E]">
                        {lowStockCount} Low-Stock Variants
                      </span>
                    </div>
                  </div>

                  <div
                    onClick={() => setActiveTab("orders")}
                    className="min-h-[136px] sm:min-h-[160px] bg-[#F8F1E3]/95 backdrop-blur-xl border border-[#E8DCC4] rounded-2xl p-4 sm:p-6 flex flex-col justify-between hover:border-[#2A9D8F] transition-colors cursor-pointer shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-[#6B6056]">
                        Operations
                      </span>
                      <ShoppingBag className="w-4 h-4 text-[#1F7A6F]" />
                    </div>
                    <p className="text-2xl sm:text-3xl font-bold text-[#1F1A14] my-2">
                      {orders.length}
                    </p>
                    <div>
                      <span className="inline-block px-3 py-1 rounded-full text-[11px] sm:text-xs font-medium bg-[#E3F3F0] text-[#1F7A6F]">
                        {suppliers.length} Suppliers · {employees.length} Staff
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              {/* Scroll cue */}
              <button
                type="button"
                aria-label="Scroll to categories"
                onClick={() =>
                  document
                    .getElementById("overview-categories")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" })
                }
                className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/15 backdrop-blur-sm border border-white/30 text-white hover:bg-white/25 cursor-pointer animate-bounce"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </section>

            {/* Categories, right below the hero */}
            <section
              id="overview-categories"
              className="max-w-[1440px] mx-auto px-4 sm:px-8 pt-10 scroll-mt-20"
            >
              <div className="bg-white/75 backdrop-blur-2xl backdrop-saturate-150 border border-white/70 rounded-3xl p-6 sm:p-10 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#EFE8DC]">
                  <div>
                    <h2 className="text-2xl font-bold text-[#1F1A14]">
                      Categories
                    </h2>
                    <p className="text-sm text-[#6B6056] mt-0.5">
                      Select a category to browse its items in Products &amp;
                      Racks.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        resetCategoryForm();
                        setActiveTab("categories");
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FFE22E] text-[#0C0A07] text-sm font-medium hover:bg-[#FFF06B] shadow-xs cursor-pointer"
                    >
                      <FolderKanban className="w-4 h-4" />
                      <span>Manage Categories</span>
                    </button>
                  </div>
                </div>

                {renderCategoryGrid()}
              </div>
            </section>

            {/* Scrollable Floor Operations Snapshot Below the Hero */}
            <section className="max-w-[1440px] mx-auto px-4 sm:px-8 py-10 space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Low-Stock & Out-of-Stock Rack Alerts */}
                <div className="bg-[#FFFDF5]/90 backdrop-blur-xl border border-[#EDE3CC] rounded-3xl p-6 shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#EFE8DC]">
                      <div>
                        <h2 className="text-lg font-bold text-[#1F1A14]">
                          Rack Stock Alerts
                        </h2>
                        <p className="text-xs text-[#6B6056] mt-0.5">
                          Variants at 10 units or fewer that need restocking
                        </p>
                      </div>
                      <button
                        onClick={() => {
                          setStockFilter("low_stock");
                          setActiveTab("products");
                        }}
                        className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#E3F3F0] text-[#1F7A6F] hover:bg-[#DDEFEC] cursor-pointer"
                      >
                        View All
                      </button>
                    </div>

                    {attentionVariants.length === 0 ? (
                      <p className="py-8 text-center text-sm text-[#6B6056]">
                        All mapped rack variants are well-stocked.
                      </p>
                    ) : (
                      <div className="mt-3 divide-y divide-[#EFE8DC]">
                        {attentionVariants.map((v, idx) => {
                          const prod = products.find(
                            (p) => p.product_id === v.product_id
                          );
                          const sz = sizeMap.get(v.size_id);
                          const c = colorMap.get(v.color_id);
                          const qty = getVariantQty(v);
                          const badge = getStockBadge(qty);
                          return (
                            <div
                              key={getVariantId(v) ?? idx}
                              className="py-3 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-[#1F1A14] truncate">
                                  {prod?.product_name || `Product #${v.product_id}`}
                                </p>
                                <p className="text-xs text-[#6B6056] flex items-center gap-2 mt-0.5">
                                  <span>
                                    {resolveSizeLabel(sz)} · {c?.color_name || "Color"}
                                  </span>
                                  <span className="inline-flex items-center gap-0.5 text-[#1F7A6F] font-medium">
                                    <MapPin className="w-3 h-3" />
                                    {getVariantLoc(v)}
                                  </span>
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badge.classes}`}
                                >
                                  {qty} pcs
                                </span>
                                {prod && (
                                  <button
                                    onClick={() => openRestockForProduct(prod, v)}
                                    className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FFE22E] text-[#0C0A07] hover:bg-[#FFF06B] cursor-pointer"
                                  >
                                    Restock
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Recent Restock / Purchase Orders */}
                <div className="bg-[#FFFDF5]/90 backdrop-blur-xl border border-[#EDE3CC] rounded-3xl p-6 shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#EFE8DC]">
                      <div>
                        <h2 className="text-lg font-bold text-[#1F1A14]">
                          Recent Purchase Orders
                        </h2>
                        <p className="text-xs text-[#6B6056] mt-0.5">
                          Latest supplier restock requests and statuses
                        </p>
                      </div>
                      <button
                        onClick={() => setActiveTab("orders")}
                        className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#E3F3F0] text-[#1F7A6F] hover:bg-[#DDEFEC] cursor-pointer"
                      >
                        Manage Orders
                      </button>
                    </div>

                    {recentOrders.length === 0 ? (
                      <p className="py-8 text-center text-sm text-[#6B6056]">
                        No purchase orders recorded yet.
                      </p>
                    ) : (
                      <div className="mt-3 divide-y divide-[#EFE8DC]">
                        {recentOrders.map((po, idx) => {
                          const resolved = resolveOrderDisplay(po);
                          const id = resolved.id ?? idx + 1;
                          const prod = products.find(
                            (p) => p.product_id === resolved.productId
                          );
                          const sup = suppliers.find(
                            (s) => s.supplier_id === po.supplier_id
                          );
                          const qty = resolved.qty;
                          return (
                            <div
                              key={`${id}-${idx}`}
                              onClick={() =>
                                setViewTarget({ kind: "order", item: po })
                              }
                              className="py-3 flex items-center justify-between gap-3 hover:bg-[#FAF6F0]/70 rounded-xl px-2 cursor-pointer"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-[#1F1A14] truncate">
                                  #{id} ·{" "}
                                  {prod?.product_name ||
                                    (resolved.productId
                                      ? `Product #${resolved.productId}`
                                      : "Restock Request")}
                                </p>
                                <p className="text-xs text-[#6B6056] truncate mt-0.5">
                                  {sup?.supplier_name || `Supplier #${po.supplier_id}`}
                                  {qty !== null ? ` · ${qty} pcs` : ""}
                                </p>
                              </div>
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-xs font-medium border shrink-0 ${getOrderStatusClasses(
                                  resolved.status
                                )}`}
                              >
                                {resolved.status}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>
          </div>
        );
      })()}

      {/* Main Content Container for Non-Overview Tabs */}
      {activeTab !== "overview" && (
        <main className="w-full flex-1 max-w-[1440px] mx-auto px-4 sm:px-8 py-5 pb-16">
          {/* ================= CATEGORIES TAB: VISIBLE CRUD PANEL + UNIQLO-STYLE GRID ================= */}
          {activeTab === "categories" && (
            <section className="bg-white/75 backdrop-blur-2xl backdrop-saturate-150 border border-white/70 rounded-3xl p-6 sm:p-10 shadow-xs">
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-6 border-b border-[#EFE8DC]">
                <div>
                  <h1 className="text-2xl font-bold text-[#1F1A14]">
                    Product Categories
                  </h1>
                  <p className="cr-desc text-sm text-[#6B6056] mt-0.5">
                    Select a category to browse its items in Products &amp;
                    Racks.
                  </p>
                </div>

                {/* Toolbar: view toggle + New Category (opens a panel) + refresh */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center bg-[#FFFFFF] border border-[#E6DDD0] rounded-full p-0.5">
                    <button
                      onClick={() => setCategoryViewMode("grid")}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer ${categoryViewMode === "grid"
                        ? "bg-[#0C0A07] text-white font-semibold"
                        : "text-[#6B6056] hover:text-[#1F1A14]"
                        }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                      <span>Cards</span>
                    </button>
                    <button
                      onClick={() => setCategoryViewMode("table")}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer ${categoryViewMode === "table"
                        ? "bg-[#0C0A07] text-white font-semibold"
                        : "text-[#6B6056] hover:text-[#1F1A14]"
                        }`}
                    >
                      <List className="w-3.5 h-3.5" />
                      <span>Table</span>
                    </button>
                  </div>

                  <button
                    onClick={openCreateCategoryModal}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#238478] text-white text-sm font-medium hover:bg-[#1C6B61] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>New Category</span>
                  </button>

                  <RefreshIconButton onClick={loadAllData} loading={loading} />
                </div>
              </div>

              {categoryViewMode === "table" && categories.length > 0
                ? renderCategoryTable()
                : renderCategoryGrid(true)}
            </section>
          )}

          {/* ================= PRODUCTS & RACKS TAB ================= */}
          {activeTab === "products" && (
            <section className="rounded-3xl">
              {/* Header Row */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-[#1F1A14]">
                    Products &amp; Rack Locations
                  </h1>
                  <p className="cr-desc text-sm text-[#6B6056] mt-0.5">
                    Switch color circles or size capsules on any item card to
                    view its colorway photo, shelf slot, and stock count.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => {
                      setAttrFeedback(null);
                      setAttributesModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FFFFFF] border border-[#2A9D8F] text-[#1F7A6F] text-sm font-medium hover:bg-[#DDEFEC] transition-colors cursor-pointer"
                  >
                    <Ruler className="w-4 h-4" />
                    <span>Manage Sizes &amp; Colors</span>
                  </button>


                  <button
                    onClick={openCreateProductModal}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#238478] text-white text-sm font-medium hover:bg-[#1C6B61] transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>New Product</span>
                  </button>

                  <button
                    onClick={() => openAddVariantModal()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#238478] text-white text-sm font-medium hover:bg-[#1C6B61] shadow-xs transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Variant</span>
                  </button>

                  <RefreshIconButton onClick={loadAllData} loading={loading} />
                </div>
              </div>

              {/* Product Filters Row */}
              <div className="mt-5 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="w-48">
                    <SearchableCombobox
                      options={[
                        { value: "all", label: "All Categories" },
                        ...categoryOptions,
                      ]}
                      value={categoryFilter}
                      onChange={setCategoryFilter}
                      placeholder="Filter category..."
                    />
                  </div>

                  <div className="inline-flex items-center gap-1.5 bg-[#FFFFFF] border border-[#E6DDD0] rounded-xl px-3 py-2">
                    <Filter className="w-3.5 h-3.5 text-[#1F7A6F]" />
                    <select
                      value={genderFilter}
                      onChange={(e) => setGenderFilter(e.target.value)}
                      aria-label="Filter by gender"
                      className="bg-transparent text-xs font-semibold text-[#1F1A14] focus:outline-none cursor-pointer"
                    >
                      <option value="all">All Genders</option>
                      <option value="Women">Women</option>
                      <option value="Men">Men</option>
                      <option value="Unisex">Unisex</option>
                      <option value="Kids">Kids</option>
                    </select>
                  </div>

                  {(
                    [
                      { key: "all", label: "All Stock" },
                      { key: "in_stock", label: "In Stock" },
                      { key: "low_stock", label: "Low Stock" },
                      { key: "out_of_stock", label: "Out of Stock" },
                    ] as const
                  ).map((pill) => {
                    const active = stockFilter === pill.key;
                    return (
                      <button
                        key={pill.key}
                        onClick={() => setStockFilter(pill.key)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${active
                          ? "bg-[#238478] text-white"
                          : "bg-[#FFFFFF] text-[#5A5047] border border-[#E6DDD0] hover:bg-[#FAF6F0]"
                          }`}
                      >
                        {pill.label}
                      </button>
                    );
                  })}

                  <div className="inline-flex items-center bg-[#FFFFFF] border border-[#E6DDD0] rounded-full p-0.5">
                    <button
                      onClick={() => setViewMode("grid")}
                      title="5-Column Product Cards"
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer ${viewMode === "grid"
                        ? "bg-[#0C0A07] text-white font-semibold"
                        : "text-[#6B6056] hover:text-[#1F1A14]"
                        }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                      <span>Cards</span>
                    </button>
                    <button
                      onClick={() => setViewMode("table")}
                      title="Flat Rack Table View"
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer ${viewMode === "table"
                        ? "bg-[#0C0A07] text-white font-semibold"
                        : "text-[#6B6056] hover:text-[#1F1A14]"
                        }`}
                    >
                      <List className="w-3.5 h-3.5" />
                      <span>Table</span>
                    </button>
                  </div>

                  {(categoryFilter !== "all" ||
                    genderFilter !== "all" ||
                    stockFilter !== "all" ||
                    searchQuery.trim() !== "") && (
                      <button
                        onClick={() => {
                          setCategoryFilter("all");
                          setGenderFilter("all");
                          setStockFilter("all");
                          setSearchQuery("");
                        }}
                        className="px-3 py-1.5 rounded-full text-xs font-medium text-[#C4532F] bg-[#FDE8E4] hover:bg-[#FAD6CF] cursor-pointer"
                      >
                        Reset Filters
                      </button>
                    )}
                </div>

                <div className="relative w-full xl:w-72">
                  <Search className="w-4 h-4 text-[#7A6F64] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search product, shelf, brand..."
                    className="w-full pl-9 pr-4 py-2 rounded-full bg-[#FFFFFF] border border-[#E6DDD0] text-sm text-[#1F1A14] placeholder:text-[#7A6F64] focus:outline-none focus:border-[#2A9D8F]"
                  />
                </div>
              </div>

              {/* Content Area */}
              {loading ? (
                <div className="py-16 text-center text-sm text-[#6B6056]">
                  Loading products and rack locations...
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="mt-6 bg-white/60 backdrop-blur-xl border border-white/70 rounded-2xl p-10 text-center shadow-[0_8px_30px_rgba(31,26,20,0.06),inset_0_1px_0_rgba(255,255,255,0.8)]">
                  <p className="text-base font-semibold text-[#1F1A14]">
                    No matching products found
                  </p>
                  <p className="text-sm text-[#6B6056] mt-1">
                    Add a new product or reset your active filters.
                  </p>
                </div>
              ) : viewMode === "grid" ? (
                /* ================= UNIQLO-INSPIRED 5-COLUMN PRODUCT CARDS ================= */
                <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                  {filteredProducts.map((prod) => {
                    const prodVariants =
                      variantsByProduct.get(prod.product_id) || [];
                    const categoryName =
                      categoryMap.get(prod.category_id)?.category_name ||
                      "Uncategorized";

                    const uniqueColorIds = Array.from(
                      new Set(prodVariants.map((v) => v.color_id))
                    );
                    const activeColorId =
                      selectedColorByProduct[prod.product_id] &&
                        uniqueColorIds.includes(
                          selectedColorByProduct[prod.product_id]
                        )
                        ? selectedColorByProduct[prod.product_id]
                        : uniqueColorIds[0];

                    const variantsForActiveColor = activeColorId
                      ? prodVariants.filter((v) => v.color_id === activeColorId)
                      : prodVariants;

                    const availableSizeIds = Array.from(
                      new Set(
                        (variantsForActiveColor.length > 0
                          ? variantsForActiveColor
                          : prodVariants
                        ).map((v) => v.size_id)
                      )
                    );

                    const activeSizeId =
                      selectedSizeByProduct[prod.product_id] &&
                        availableSizeIds.includes(
                          selectedSizeByProduct[prod.product_id]
                        )
                        ? selectedSizeByProduct[prod.product_id]
                        : availableSizeIds[0];

                    const activeVariant =
                      prodVariants.find(
                        (v) =>
                          v.color_id === activeColorId &&
                          v.size_id === activeSizeId
                      ) ||
                      variantsForActiveColor[0] ||
                      prodVariants[0];

                    const activeColorObj = activeColorId
                      ? colorMap.get(activeColorId)
                      : undefined;
                    const swatchHex = resolveSwatchHex(activeColorObj);

                    const colorImgKey = `variant-${prod.product_id}-${activeColorId}`;
                    const prodImgKey = `product-${prod.product_id}`;
                    const displayImage =
                      activeVariant?.variant_image ||
                      customImages[colorImgKey] ||
                      prod.product_image ||
                      customImages[prodImgKey] ||
                      "";

                    const displayStock = activeVariant
                      ? getVariantQty(activeVariant)
                      : 0;
                    const badge = getStockBadge(displayStock);
                    const BadgeIcon = badge.icon;

                    const hasPrice =
                      prod.product_price !== null &&
                      prod.product_price !== undefined &&
                      String(prod.product_price) !== "";

                    const linkedSupplier = suppliers.find(
                      (sp) =>
                        String(sp.supplier_id) === getProductSupplierId(prod)
                    );

                    return (
                      <div
                        key={prod.product_id}
                        className="bg-white/70 border border-white/70 rounded-2xl overflow-hidden flex flex-col justify-between shadow-2xs hover:border-[#C7C1A2] transition-all"
                      >
                        <div>
                          {/* Flush Full-Bleed Uncropped Photo Frame */}
                          <div
                            onClick={() =>
                              displayImage &&
                              openLightbox(
                                displayImage,
                                prod.product_name,
                                `${categoryName}${activeColorObj
                                  ? ` · ${activeColorObj.color_name}`
                                  : ""
                                }`
                              )
                            }
                            title={
                              displayImage
                                ? "Click photo to open full-screen zoom"
                                : undefined
                            }
                            className={`group relative aspect-[4/5] w-full flex items-center justify-center overflow-hidden border-b border-[#EFE8DC] ${displayImage ? "cursor-zoom-in" : ""
                              }`}
                            style={{
                              backgroundColor: displayImage
                                ? "#F4F4F1"
                                : `${swatchHex}22`,
                            }}
                          >
                            {/* Upper-Left: Category Pill */}
                            <span className="absolute top-2.5 left-2.5 z-10 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#FFFFFF]/95 text-[#3D342B] border border-[#E6DDD0] shadow-2xs">
                              {categoryName}
                            </span>

                            {/* Upper-Right: Zoom Icon */}
                            {displayImage && (
                              <span className="absolute top-2.5 right-2.5 z-10 p-1.5 rounded-full bg-[#0C0A07]/65 text-white opacity-90 group-hover:opacity-100 group-hover:bg-[#0C0A07] transition-all shadow-2xs">
                                <ZoomIn className="w-3.5 h-3.5" />
                              </span>
                            )}

                            {/* Lower-Right: Shelf / Rack Location Badge */}
                            {activeVariant && (
                              <span className="absolute bottom-2.5 right-2.5 z-10 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#FFFFFF]/95 text-[#1F7A6F] border border-[#BFE3DE] shadow-2xs">
                                <MapPin className="w-2.5 h-2.5 shrink-0" />
                                <span className="max-w-[95px] truncate">
                                  {getVariantLoc(activeVariant)}
                                </span>
                              </span>
                            )}

                            {displayImage ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={displayImage}
                                alt={prod.product_name}
                                className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
                              />
                            ) : (
                              <div className="flex flex-col items-center justify-center gap-2 px-3 text-center">
                                <div
                                  className="w-14 h-14 rounded-2xl shadow-xs border border-black/10 flex items-center justify-center transition-colors"
                                  style={{ backgroundColor: swatchHex }}
                                >
                                  <Package className="w-6 h-6 text-white drop-shadow-xs" />
                                </div>
                                <span className="text-[11px] font-medium text-[#6B6056]">
                                  {activeColorObj
                                    ? activeColorObj.color_name
                                    : "No color mapped"}
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Below Photo: Smaller Color Circles (LEFT) + CRUD Icons (RIGHT) */}
                          <div className="px-3 pt-2.5 flex items-center justify-between gap-2">
                            <div className="flex items-center justify-start gap-1.5 flex-wrap">
                              {uniqueColorIds.length > 0 ? (
                                uniqueColorIds.map((cId) => {
                                  const cObj = colorMap.get(cId);
                                  const hex = resolveSwatchHex(cObj);
                                  const isSelected = cId === activeColorId;
                                  return (
                                    <button
                                      key={cId}
                                      type="button"
                                      onClick={() =>
                                        setSelectedColorByProduct((prev) => ({
                                          ...prev,
                                          [prod.product_id]: cId,
                                        }))
                                      }
                                      title={cObj?.color_name || "Color"}
                                      className={`w-3 h-3 rounded-full border transition-all cursor-pointer ${isSelected
                                        ? "ring-1 ring-offset-1.5 ring-[#2A9D8F] border-black/30 scale-105"
                                        : "border-black/25 hover:scale-105"
                                        }`}
                                      style={{ backgroundColor: hex }}
                                    />
                                  );
                                })
                              ) : (
                                <span className="text-[10px] italic text-[#7A6F64]">
                                  No colors yet
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                onClick={() => setInspectProduct(prod)}
                                title="View Details"
                                className="p-1 rounded-full text-[#5A5047] hover:text-[#1F1A14] hover:bg-[#EFE7DB] cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => openEditProductModal(prod)}
                                title="Edit Product"
                                className="p-1 rounded-full text-[#5A5047] hover:text-[#1F7A6F] hover:bg-[#DDEFEC] cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteProduct(prod)}
                                title="Delete Product"
                                className="p-1 rounded-full text-[#5A5047] hover:text-[#C4532F] hover:bg-[#FDE8E4] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Product Info with Balanced Color Hierarchy & Right-Aligned Stock Count */}
                          <div className="px-3 pt-1.5 pb-2.5 text-left space-y-0.5">
                            {/* Brand · Gender (Left) + pcs count (Right) */}
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-[11px] font-medium text-[#6B6056] line-clamp-1">
                                {prod.product_brand
                                  ? `${prod.product_brand} · ${prod.product_gender}`
                                  : prod.product_gender}
                              </p>
                              {activeVariant && (
                                <span className="text-[11px] font-bold text-[#1F7A6F] shrink-0">
                                  {displayStock} pcs
                                </span>
                              )}
                            </div>

                            {/* Product Name */}
                            <h3
                              onClick={() => setInspectProduct(prod)}
                              className="text-sm font-bold text-[#1F1A14] leading-snug line-clamp-1 cursor-pointer hover:text-[#1F7A6F]"
                              title={prod.product_name}
                            >
                              {prod.product_name}
                            </h3>

                            {/* Slightly Larger Price in Warm Terracotta */}
                            {hasPrice && (
                              <p className="text-sm sm:text-[15px] font-extrabold text-[#264653] pt-0.5">
                                PHP{" "}
                                {Number(prod.product_price).toLocaleString(
                                  "en-PH",
                                  {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  }
                                )}
                              </p>
                            )}

                            {/* Linked Supplier (clickable) + Quick Restock */}
                            <div className="pt-1.5 flex items-center justify-between gap-1.5">
                              {linkedSupplier ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setViewTarget({
                                      kind: "supplier",
                                      item: linkedSupplier,
                                    })
                                  }
                                  title="View supplier details"
                                  className="inline-flex items-center gap-1 min-w-0 text-[10px] font-medium text-[#1F7A6F] hover:underline cursor-pointer"
                                >
                                  <Link2 className="w-2.5 h-2.5 shrink-0" />
                                  <span className="truncate">
                                    {linkedSupplier.supplier_name}
                                  </span>
                                </button>
                              ) : (
                                <span className="text-[10px] italic text-[#7A6F64]">
                                  No supplier linked
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  openRestockForProduct(prod, activeVariant)
                                }
                                title="Create pre-filled restock request"
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#E3F3F0] text-[#1F7A6F] border border-[#BFE3DE] hover:bg-[#DDEFEC] cursor-pointer shrink-0"
                              >
                                <PackagePlus className="w-2.5 h-2.5" />
                                Restock
                              </button>
                            </div>

                            {/* Size Capsules (Warm Terracotta Active Pill) */}
                            <div className="pt-2 flex items-center justify-start gap-1 flex-wrap">
                              {availableSizeIds.length > 0 ? (
                                availableSizeIds.map((sId) => {
                                  const sObj = sizeMap.get(sId);
                                  const isSelected = sId === activeSizeId;
                                  return (
                                    <button
                                      key={sId}
                                      type="button"
                                      onClick={() =>
                                        setSelectedSizeByProduct((prev) => ({
                                          ...prev,
                                          [prod.product_id]: sId,
                                        }))
                                      }
                                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border transition-colors cursor-pointer ${isSelected
                                        ? "bg-[#238478] text-white border-[#238478]"
                                        : "bg-[#FAF6F0] text-[#5A5047] border-[#E6DDD0] hover:border-[#2A9D8F]"
                                        }`}
                                    >
                                      {resolveSizeLabel(sObj)}
                                    </button>
                                  );
                                })
                              ) : (
                                <span className="text-[10px] italic text-[#7A6F64]">
                                  No sizes mapped
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Bottom Manager Status & Variant CRUD Footer */}
                        <div className="px-3 py-2.5 bg-[#FAF6F0] border-t border-[#EFE8DC] space-y-2">
                          {activeVariant ? (
                            <>
                              <div className="flex items-center justify-between gap-1.5">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${badge.classes}`}
                                >
                                  <BadgeIcon className="w-2.5 h-2.5" />
                                  <span>{badge.label}</span>
                                </span>

                                <div className="flex items-center gap-0.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openAddVariantModal(prod.product_id)
                                    }
                                    title={`Add Another Size/Color Variant (${prodVariants.length} total)`}
                                    className="p-1 rounded-full text-[#92400E] hover:bg-[#FEF3C7] cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setViewTarget({
                                        kind: "variant",
                                        item: activeVariant,
                                      })
                                    }
                                    title="View Active Variant Details"
                                    className="p-1 rounded-full text-[#5A5047] hover:text-[#1F1A14] hover:bg-[#EFE7DB] cursor-pointer"
                                  >
                                    <Eye className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openEditVariantModal(activeVariant)
                                    }
                                    title="Edit Active Variant (Shelf / Stock / Photo)"
                                    className="p-1 rounded-full text-[#5A5047] hover:text-[#1F7A6F] hover:bg-[#DDEFEC] cursor-pointer"
                                  >
                                    <Pencil className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDeleteVariant(activeVariant)
                                    }
                                    title="Delete Active Variant Only"
                                    className="p-1 rounded-full text-[#5A5047] hover:text-[#C4532F] hover:bg-[#FDE8E4] cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                openAddVariantModal(prod.product_id)
                              }
                              className="w-full py-1.5 rounded-full text-xs font-medium bg-[#238478] text-white hover:bg-[#1C6B61] transition-colors cursor-pointer"
                            >
                              + Assign Size, Color &amp; Shelf
                            </button>
                          )}
                        </div>

                      </div>
                    );
                  })}
                </div>
              ) : (
                /* ================= GROUPED COMPACT TABLE VIEW (MERGED PRODUCT CELLS) ================= */
                <div className="mt-6 bg-white/60 backdrop-blur-xl border border-white/70 rounded-2xl overflow-x-auto shadow-[0_8px_30px_rgba(31,26,20,0.06),inset_0_1px_0_rgba(255,255,255,0.8)]">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#EFE8DC] text-[11px] font-bold uppercase tracking-wider text-[#6B6056]">
                        <th className="py-3.5 px-4">Product &amp; Brand</th>
                        <th className="py-3.5 px-4">Price</th>
                        <th className="py-3.5 px-4">Category</th>
                        <th className="py-3.5 px-4 text-right">Product CRUD</th>
                        <th className="py-3.5 px-4">Size &amp; Color</th>
                        <th className="py-3.5 px-4">Shelf Location</th>
                        <th className="py-3.5 px-4 text-right">Stock Qty</th>
                        <th className="py-3.5 px-4">Status</th>
                        <TimestampHeaders />
                        <th className="py-3.5 px-4 text-right">Variant CRUD</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE8DC] text-sm">
                      {filteredProducts.flatMap((prod, pIdx) => {
                        const prodVars =
                          variantsByProduct.get(prod.product_id) || [];
                        const catName =
                          categoryMap.get(prod.category_id)?.category_name ||
                          "General";
                        const linkedSup = suppliers.find(
                          (sp) =>
                            String(sp.supplier_id) === getProductSupplierId(prod)
                        );
                        const priceText =
                          prod.product_price !== null &&
                            prod.product_price !== undefined &&
                            String(prod.product_price) !== ""
                            ? `₱${Number(prod.product_price).toLocaleString()}`
                            : "—";
                        const groupBorder =
                          pIdx > 0 ? "border-t-2 border-[#E2D8C8]" : "";

                        if (prodVars.length === 0) {
                          return (
                            <tr
                              key={`prod-empty-${prod.product_id}`}
                              onClick={() => setInspectProduct(prod)}
                              className={`hover:bg-[#FAF6F0] cursor-pointer ${groupBorder}`}
                            >
                              <td className="py-3.5 px-4 align-top">
                                <div
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setInspectProduct(prod);
                                  }}
                                  className="font-bold text-[#1F1A14] hover:text-[#1F7A6F] cursor-pointer"
                                >
                                  {prod.product_name}
                                </div>
                                <div className="text-xs text-[#6B6056]">
                                  {prod.product_brand
                                    ? `${prod.product_brand} · ${prod.product_gender}`
                                    : prod.product_gender}
                                </div>
                                {linkedSup && (
                                  <div className="text-[11px] text-[#1F7A6F] mt-0.5">
                                    Supplier: {linkedSup.supplier_name}
                                  </div>
                                )}
                              </td>
                              <td className="py-3.5 px-4 align-top font-bold text-[#1F7A6F]">
                                {priceText}
                              </td>
                              <td className="py-3.5 px-4 align-top">
                                <span className="px-2.5 py-1 rounded-full text-xs bg-[#EFE7DB] text-[#3D342B]">
                                  {catName}
                                </span>
                              </td>
                              <td
                                className="py-3.5 px-4 align-top text-right whitespace-nowrap border-r border-[#EFE8DC]"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  onClick={() => setInspectProduct(prod)}
                                  title="View Product Details"
                                  className="p-1.5 text-[#5A5047] hover:text-[#1F1A14] cursor-pointer"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => openEditProductModal(prod)}
                                  title="Edit Product"
                                  className="p-1.5 text-[#5A5047] hover:text-[#1F7A6F] cursor-pointer"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDeleteProduct(prod)}
                                  title="Delete Product"
                                  className="p-1.5 text-[#5A5047] hover:text-[#C4532F] cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                              <td
                                colSpan={3}
                                className="py-3.5 px-4 text-xs italic text-[#7A6F64]"
                              >
                                No size or color variants mapped yet.
                              </td>
                              <td className="py-3.5 px-4">
                                <span className="text-xs text-[#7A6F64]">—</span>
                              </td>
                              <TimestampCells record={prod} />
                              <td
                                className="py-3.5 px-4 text-right whitespace-nowrap"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  onClick={() =>
                                    openAddVariantModal(prod.product_id)
                                  }
                                  className="px-3 py-1 rounded-full text-xs font-medium bg-[#238478] text-white hover:bg-[#1C6B61] cursor-pointer"
                                >
                                  + Add Variant
                                </button>
                              </td>
                            </tr>
                          );
                        }

                        return prodVars.map((v, vIdx) => {
                          const isFirst = vIdx === 0;
                          const sizeObj = sizeMap.get(v.size_id);
                          const colorObj = colorMap.get(v.color_id);
                          const qty = getVariantQty(v);
                          const badge = getStockBadge(qty);
                          const BadgeIcon = badge.icon;

                          return (
                            <tr
                              key={`var-${getVariantId(v) ?? vIdx}-${prod.product_id}`}
                              onClick={() =>
                                setViewTarget({ kind: "variant", item: v })
                              }
                              className={`hover:bg-[#FAF6F0] cursor-pointer ${isFirst ? groupBorder : ""
                                }`}
                            >
                              {isFirst && (
                                <>
                                  <td
                                    rowSpan={prodVars.length}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setInspectProduct(prod);
                                    }}
                                    className="py-3.5 px-4 align-top bg-white/35"
                                  >
                                    <div className="font-bold text-[#1F1A14] hover:text-[#1F7A6F] cursor-pointer">
                                      {prod.product_name}
                                    </div>
                                    <div className="text-xs text-[#6B6056]">
                                      {prod.product_brand
                                        ? `${prod.product_brand} · ${prod.product_gender}`
                                        : prod.product_gender}
                                    </div>
                                    {linkedSup && (
                                      <div className="text-[11px] text-[#1F7A6F] mt-0.5">
                                        Supplier: {linkedSup.supplier_name}
                                      </div>
                                    )}
                                    <div className="mt-1.5">
                                      <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#E3F3F0] text-[#1F7A6F]">
                                        {prodVars.length}{" "}
                                        {prodVars.length === 1
                                          ? "variant"
                                          : "variants"}
                                      </span>
                                    </div>
                                  </td>
                                  <td
                                    rowSpan={prodVars.length}
                                    onClick={(e) => e.stopPropagation()}
                                    className="py-3.5 px-4 align-top font-bold text-[#1F7A6F] bg-white/35"
                                  >
                                    {priceText}
                                  </td>
                                  <td
                                    rowSpan={prodVars.length}
                                    onClick={(e) => e.stopPropagation()}
                                    className="py-3.5 px-4 align-top bg-white/35"
                                  >
                                    <span className="px-2.5 py-1 rounded-full text-xs bg-[#EFE7DB] text-[#3D342B]">
                                      {catName}
                                    </span>
                                  </td>
                                  <td
                                    rowSpan={prodVars.length}
                                    onClick={(e) => e.stopPropagation()}
                                    className="py-3.5 px-4 align-top text-right whitespace-nowrap border-r border-[#EFE8DC] bg-white/35"
                                  >
                                    <div className="inline-flex items-center gap-0.5">
                                      <button
                                        onClick={() => setInspectProduct(prod)}
                                        title="View Product Details"
                                        className="p-1.5 text-[#5A5047] hover:text-[#1F1A14] cursor-pointer"
                                      >
                                        <Eye className="w-4 h-4" />
                                      </button>
                                      <button
                                        onClick={() =>
                                          openEditProductModal(prod)
                                        }
                                        title="Edit Product"
                                        className="p-1.5 text-[#5A5047] hover:text-[#1F7A6F] cursor-pointer"
                                      >
                                        <Pencil className="w-4 h-4" />
                                      </button>
                                      <button
                                        onClick={() =>
                                          handleDeleteProduct(prod)
                                        }
                                        title="Delete Product"
                                        className="p-1.5 text-[#5A5047] hover:text-[#C4532F] cursor-pointer"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </div>
                                    <div className="mt-1">
                                      <button
                                        onClick={() =>
                                          openAddVariantModal(prod.product_id)
                                        }
                                        className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A] hover:bg-[#FDE68A] cursor-pointer"
                                      >
                                        + Variant
                                      </button>
                                    </div>
                                  </td>
                                </>
                              )}
                              <td className="py-3.5 px-4">
                                <div className="inline-flex items-center gap-2">
                                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#E3F3F0] text-[#1F7A6F]">
                                    {resolveSizeLabel(sizeObj)}
                                  </span>
                                  <span
                                    className="w-3 h-3 rounded-full border border-black/20"
                                    style={{
                                      backgroundColor:
                                        resolveSwatchHex(colorObj),
                                    }}
                                  />
                                  <span className="text-xs text-[#3D342B]">
                                    {colorObj?.color_name || "—"}
                                  </span>
                                </div>
                              </td>
                              <td className="py-3.5 px-4">
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1F7A6F]">
                                  <MapPin className="w-3.5 h-3.5" />
                                  {getVariantLoc(v)}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-right font-bold text-[#1F7A6F]">
                                {qty}
                              </td>
                              <td className="py-3.5 px-4">
                                <span
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border ${badge.classes}`}
                                >
                                  <BadgeIcon className="w-3.5 h-3.5" />
                                  {badge.label}
                                </span>
                              </td>
                              <TimestampCells record={v} />
                              <td
                                className="py-3.5 px-4 text-right whitespace-nowrap"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  onClick={() =>
                                    setViewTarget({ kind: "variant", item: v })
                                  }
                                  title="View Variant Details"
                                  className="p-1.5 text-[#5A5047] hover:text-[#1F1A14] cursor-pointer"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => openEditVariantModal(v)}
                                  title="Edit Variant"
                                  className="p-1.5 text-[#5A5047] hover:text-[#1F7A6F] cursor-pointer"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDeleteVariant(v)}
                                  title="Delete Variant"
                                  className="p-1.5 text-[#5A5047] hover:text-[#C4532F] cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          );
                        });
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* ================= PURCHASE ORDERS TAB (RESTOCK REQUESTS · CARDS / TABLE TOGGLE) ================= */}
          {activeTab === "orders" && (
            <section className="rounded-3xl">
              {orderSwitch}
              <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
                <div>
                  <h1 className="text-2xl font-bold text-[#1F1A14]">
                    Purchase Orders
                  </h1>
                  <p className="cr-desc text-sm text-[#6B6056] mt-0.5">
                    Create, update, and track restock requests sent to
                    suppliers.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center bg-[#FFFFFF] border border-[#E6DDD0] rounded-full p-0.5">
                    <button
                      onClick={() => setOrderViewMode("grid")}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer ${orderViewMode === "grid"
                        ? "bg-[#0C0A07] text-white font-semibold"
                        : "text-[#6B6056] hover:text-[#1F1A14]"
                        }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                      <span>Cards</span>
                    </button>
                    <button
                      onClick={() => setOrderViewMode("table")}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer ${orderViewMode === "table"
                        ? "bg-[#0C0A07] text-white font-semibold"
                        : "text-[#6B6056] hover:text-[#1F1A14]"
                        }`}
                    >
                      <List className="w-3.5 h-3.5" />
                      <span>Table</span>
                    </button>
                  </div>

                  <button
                    onClick={openCreateOrderModal}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#238478] text-white text-sm font-medium hover:bg-[#1C6B61] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>New Restock Request</span>
                  </button>

                  <RefreshIconButton onClick={loadAllData} loading={loading} />
                </div>
              </div>

              {orders.length === 0 ? (
                <div className="bg-white/60 backdrop-blur-xl border border-white/70 rounded-2xl p-8 text-center text-sm text-[#6B6056] shadow-[0_8px_30px_rgba(31,26,20,0.06),inset_0_1px_0_rgba(255,255,255,0.8)]">
                  No purchase orders recorded yet.
                </div>
              ) : orderViewMode === "table" ? (
                <div className="bg-white/60 backdrop-blur-xl border border-white/70 rounded-2xl overflow-x-auto shadow-[0_8px_30px_rgba(31,26,20,0.06),inset_0_1px_0_rgba(255,255,255,0.8)]">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#EFE8DC] text-xs uppercase text-[#6B6056]">
                        <th className="py-3.5 px-4">PO #</th>
                        <th className="py-3.5 px-4">Product</th>
                        <th className="py-3.5 px-4">Variant</th>
                        <th className="py-3.5 px-4 text-right">Qty</th>
                        <th className="py-3.5 px-4">Supplier</th>
                        <th className="py-3.5 px-4">Handled By</th>
                        <th className="py-3.5 px-4">Order Date</th>
                        <th className="py-3.5 px-4">Status</th>
                        <TimestampHeaders />
                        <th className="py-3.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE8DC]">
                      {orders.map((po, idx) => {
                        const resolved = resolveOrderDisplay(po);
                        const id = resolved.id ?? idx + 1;
                        const sup = suppliers.find(
                          (sp) => sp.supplier_id === po.supplier_id
                        );
                        const prod = products.find(
                          (pr) => pr.product_id === resolved.productId
                        );
                        const emp = employees.find(
                          (em) => em.employee_id === po.employee_id
                        );
                        const qty = resolved.qty;
                        return (
                          <tr
                            key={`${id}-${idx}`}
                            onClick={() =>
                              setViewTarget({ kind: "order", item: po })
                            }
                            className="hover:bg-[#FAF6F0] cursor-pointer"
                          >
                            <td className="py-3.5 px-4 font-bold">#{id}</td>
                            <td className="py-3.5 px-4 font-semibold text-[#1F1A14]">
                              {prod?.product_name ||
                                (resolved.productId
                                  ? `Product #${resolved.productId}`
                                  : "—")}
                            </td>
                            <td className="py-3.5 px-4 text-[#3D342B]">
                              {getVariantLabelById(
                                resolved.variantId,
                                po.size_id,
                                po.color_id
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right font-bold text-[#1F7A6F] whitespace-nowrap">
                              {qty !== null ? `${qty} pcs` : "—"}
                            </td>
                            <td className="py-3.5 px-4">
                              {sup?.supplier_name ||
                                `Supplier #${po.supplier_id}`}
                            </td>
                            <td className="py-3.5 px-4 text-[#3D342B]">
                              {emp ? getEmployeeFullName(emp) : "—"}
                            </td>
                            <td className="py-3.5 px-4 text-[#6B6056] whitespace-nowrap">
                              {formatDateOnly(resolved.orderDate)}
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`px-2.5 py-1 rounded-full text-xs font-medium border whitespace-nowrap ${getOrderStatusClasses(
                                  resolved.status
                                )}`}
                              >
                                {resolved.status}
                              </span>
                            </td>
                            <TimestampCells record={po} />
                            <td
                              className="py-3.5 px-4 text-right whitespace-nowrap"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                onClick={() =>
                                  setViewTarget({ kind: "order", item: po })
                                }
                                title="View Details"
                                className="p-1.5 text-[#5A5047] hover:text-[#1F1A14] cursor-pointer"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => openEditOrderModal(po)}
                                title="Edit Restock Request"
                                className="p-1.5 text-[#5A5047] hover:text-[#1F7A6F] cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDeleteOrder(po)}
                                title="Delete Purchase Order"
                                className="p-1.5 text-[#5A5047] hover:text-[#C4532F] cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {orders.map((po, idx) => {
                    const resolved = resolveOrderDisplay(po);
                    const id = resolved.id ?? idx + 1;
                    const sup = suppliers.find(
                      (sp) => sp.supplier_id === po.supplier_id
                    );
                    const prod = products.find(
                      (pr) => pr.product_id === resolved.productId
                    );
                    const emp = employees.find(
                      (em) => em.employee_id === po.employee_id
                    );
                    const qty = resolved.qty;
                    return (
                      <div
                        key={`${id}-${idx}`}
                        onClick={() =>
                          setViewTarget({ kind: "order", item: po })
                        }
                        className="bg-white/70 border border-white/70 rounded-2xl p-5 flex flex-col justify-between gap-3 cursor-pointer hover:border-[#C7C1A2] transition-colors"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-xs font-semibold uppercase text-[#1F7A6F]">
                              PO #{id}
                            </span>
                            <div
                              className="flex items-center gap-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                onClick={() =>
                                  setViewTarget({ kind: "order", item: po })
                                }
                                title="View Details"
                                className="p-1.5 rounded-full text-[#5A5047] hover:text-[#1F1A14] hover:bg-[#EFE7DB] cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => openEditOrderModal(po)}
                                title="Edit Restock Request"
                                className="p-1.5 rounded-full text-[#5A5047] hover:text-[#1F7A6F] hover:bg-[#DDEFEC] cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteOrder(po)}
                                title="Delete Purchase Order"
                                className="p-1.5 rounded-full text-[#5A5047] hover:text-[#C4532F] hover:bg-[#FDE8E4] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <h3 className="text-base font-bold text-[#1F1A14]">
                            {prod?.product_name ||
                              (resolved.productId
                                ? `Product #${resolved.productId}`
                                : "Restock request")}
                          </h3>
                          <p className="text-xs text-[#6B6056] mt-0.5">
                            {getVariantLabelById(
                              resolved.variantId,
                              po.size_id,
                              po.color_id
                            )}
                            {qty !== null ? ` · ${qty} pcs` : ""}
                          </p>
                          <p className="text-xs text-[#3D342B] mt-2">
                            {sup?.supplier_name ||
                              `Supplier #${po.supplier_id}`}
                            {emp ? ` · ${getEmployeeFullName(emp)}` : ""}
                          </p>
                          <p className="text-xs text-[#7A6F64] mt-0.5">
                            Ordered {formatDateOnly(resolved.orderDate)}
                          </p>
                          <span
                            className={`inline-block mt-2 px-2.5 py-0.5 rounded-full text-xs font-medium border ${getOrderStatusClasses(
                              resolved.status
                            )}`}
                          >
                            {resolved.status}
                          </span>
                        </div>
                        <div className="pt-2 border-t border-[#EFE8DC]">
                          <TimestampFooter record={po} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* ================= STAFF REQUESTS TAB (APPROVAL QUEUE) ================= */}
          {activeTab === "requests" && (
            <section className="rounded-3xl">
              {orderSwitch}
              <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
                <div>
                  <h1 className="text-2xl font-bold text-[#1F1A14]">Staff Requests</h1>
                  <p className="cr-desc text-sm text-[#6B6056] mt-0.5">
                    Restock requests from your floor staff. Approve or decline them, then turn approved ones into a purchase order.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8A7F70]" />
                    <input
                      value={reqSearch}
                      onChange={(e) => setReqSearch(e.target.value)}
                      placeholder="Search item, staff or note"
                      className="w-56 rounded-full border border-[#E6DDD0] bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#238478]"
                    />
                  </div>
                  <button
                    onClick={() => loadStaffRequests()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#E6DDD0] bg-white text-sm font-medium text-[#3D342B] hover:bg-[#FBF7EE] cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Refresh</span>
                  </button>
                </div>
              </div>

              {/* status filter */}
              <div className="flex flex-wrap gap-2 mb-5">
                {(["all", ...REQ_STATUSES] as const).map((st) => {
                  const count = st === "all" ? staffRequests.length : staffRequests.filter((r) => reqStatusOf(r) === st).length;
                  const on = reqFilter === st;
                  return (
                    <button
                      key={st}
                      onClick={() => setReqFilter(st)}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${on ? "bg-[#264653] border-[#264653] text-white" : "bg-white border-[#E6DDD0] text-[#3D342B] hover:bg-[#FBF7EE]"}`}
                    >
                      {st === "all" ? "All" : st} · {count}
                    </button>
                  );
                })}
              </div>

              {reqError && (
                <div className="mb-4 rounded-xl border border-[#F5C6BD] bg-[#FDE8E4] px-4 py-3 text-sm text-[#B42318]">{reqError}</div>
              )}

              {!reqError && requestRows.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#D9CFBB] bg-white/60 px-6 py-14 text-center">
                  <p className="font-semibold">{staffRequests.length === 0 ? "No staff requests yet" : "Nothing matches that filter"}</p>
                  <p className="mt-1 text-sm text-[#5C5246]">
                    {staffRequests.length === 0
                      ? "When staff tap \u201CRequest restock\u201D on an item, it will show up here for approval."
                      : "Try another status or clear the search."}
                  </p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {requestRows.map(({ r, variant, prod, color, size, who, status }) => {
                    const qty = variant ? getVariantQty(variant) : null;
                    const stock = qty === null ? null : qty <= 0 ? "out" : qty <= 10 ? "low" : "in";
                    const photo =
                      variant?.variant_image ||
                      (variant ? customImages[`variant-${variant.product_id}-${variant.color_id}`] : "") ||
                      prod?.product_image ||
                      (prod ? customImages[`product-${prod.product_id}`] : "") ||
                      "";
                    const handledBy = status !== "Pending" ? handledByOf(r) : "";
                    const busy = reqBusyId === r.request_id;
                    const declining = declineFor === r.request_id;
                    return (
                      <li key={r.request_id} className="rounded-2xl border border-[#EADFCB] bg-white p-4 sm:p-5">
                        <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
                          {/* item */}
                          <div className="flex min-w-0 flex-1 gap-4">
                            <div className="relative h-24 w-[72px] shrink-0 overflow-hidden rounded-lg bg-[#F1EADB]">
                              {photo ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={photo} alt={prod?.product_name ?? "Item"} className="absolute inset-0 h-full w-full object-cover object-top" />
                              ) : (
                                <div className="absolute inset-0 grid place-items-center text-[#B8AD97]">
                                  <ImageIcon className="h-5 w-5" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-[15px] font-semibold leading-snug">{prod?.product_name ?? `Variant #${r.variant_id}`}</h3>
                                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${REQ_STYLE[status]}`}>{status}</span>
                              </div>
                              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5C5246]">
                                {prod?.product_brand && <span>{prod.product_brand}</span>}
                                {color && (
                                  <span className="inline-flex items-center gap-1">
                                    <span className="h-3 w-3 rounded-full border border-black/10" style={{ backgroundColor: resolveSwatchHex(color) }} />
                                    {color.color_name}
                                  </span>
                                )}
                                {size && <span>· {size.size_name ?? `Size #${size.size_id}`}</span>}
                                {variant && (
                                  <span className="inline-flex items-center gap-1">
                                    <MapPin className="h-3 w-3 text-[#264653]" /> {getVariantLoc(variant)}
                                  </span>
                                )}
                              </p>
                              {qty !== null && (
                                <p className="text-xs text-[#5C5246]">
                                  On the racks now: <span className="font-semibold text-[#1F1A14]">{qty} pcs</span>{" "}
                                  <span className={`ml-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${stock === "out" ? "bg-[#FDE8E8] text-[#B42318]" : stock === "low" ? "bg-[#FEF3C7] text-[#92400E]" : "bg-[#E3F3F0] text-[#1F7A6F]"}`}>
                                    {stock === "out" ? "Out of stock" : stock === "low" ? "Low stock" : "In stock"}
                                  </span>
                                </p>
                              )}
                              {r.note && <p className="text-sm text-[#3D342B]">&ldquo;{r.note}&rdquo;</p>}
                              {r.manager_note && (
                                <p className="rounded-xl bg-[#FBF7EE] px-3 py-1.5 text-xs text-[#5C5246]">
                                  <span className="font-semibold text-[#264653]">Your note:</span> {r.manager_note}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* quantity + who */}
                          <div className="flex shrink-0 gap-6 lg:w-[300px] lg:justify-between">
                            <div>
                              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8A7F70]">Requested</p>
                              <p className="mt-0.5 text-2xl font-extrabold text-[#264653]">+{r.quantity_requested}</p>
                              <p className="text-xs text-[#8A7F70]">pcs</p>
                            </div>
                            <div className="min-w-0">
                              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8A7F70]">Requested by</p>
                              <div className="mt-1 flex items-center gap-2">
                                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#264653] text-xs font-bold text-white">
                                  {who.name.trim().charAt(0).toUpperCase() || "?"}
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-semibold">{who.name}</p>
                                  <p className="truncate text-xs text-[#8A7F70]">{who.role}</p>
                                </div>
                              </div>
                              <p className="mt-1 text-xs text-[#8A7F70]">{formatDateTime(r.created_at)}</p>
                              {handledBy && (
                                <div className="mt-2.5">
                                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8A7F70]">Handled by</p>
                                  <p className="truncate text-sm font-semibold">{handledBy}</p>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* actions */}
                          <div className="flex shrink-0 flex-wrap items-center gap-2 lg:w-[170px] lg:flex-col lg:items-stretch">
                            {status === "Pending" && (
                              <>
                                <button
                                  disabled={busy}
                                  onClick={() => updateRequest(r, "Approved")}
                                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#238478] px-4 py-2 text-sm font-medium text-white hover:bg-[#1C6B61] cursor-pointer disabled:opacity-50"
                                >
                                  <Check className="h-4 w-4" /> Approve
                                </button>
                                <button
                                  disabled={busy}
                                  onClick={() => {
                                    setDeclineFor(declining ? null : r.request_id);
                                    setDeclineNote("");
                                  }}
                                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#F0C9C0] bg-[#FDECE8] px-4 py-2 text-sm font-medium text-[#C2410C] cursor-pointer disabled:opacity-50"
                                >
                                  <X className="h-4 w-4" /> Decline
                                </button>
                              </>
                            )}
                            {status === "Approved" && (
                              <>
                                {prod && variant && (
                                  <button
                                    disabled={busy}
                                    onClick={() => createOrderFromRequest(r, prod, variant)}
                                    className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#238478] px-4 py-2 text-sm font-medium text-white hover:bg-[#1C6B61] cursor-pointer disabled:opacity-50"
                                  >
                                    <PackagePlus className="h-4 w-4" /> Create order
                                  </button>
                                )}
                                <button
                                  disabled={busy}
                                  onClick={() => updateRequest(r, "Ordered")}
                                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#E6DDD0] bg-white px-4 py-2 text-sm font-medium text-[#3D342B] hover:bg-[#FBF7EE] cursor-pointer disabled:opacity-50"
                                >
                                  <Truck className="h-4 w-4" /> Mark ordered
                                </button>
                              </>
                            )}
                            {(status === "Declined" || status === "Ordered") && (
                              <button
                                disabled={busy}
                                onClick={() => updateRequest(r, "Pending")}
                                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#E6DDD0] bg-white px-4 py-2 text-sm font-medium text-[#3D342B] hover:bg-[#FBF7EE] cursor-pointer disabled:opacity-50"
                              >
                                <RotateCcw className="h-4 w-4" /> Reopen
                              </button>
                            )}
                          </div>
                        </div>

                        {declining && (
                          <div className="mt-4 flex flex-col gap-2 border-t border-[#EFE8DC] pt-4 sm:flex-row sm:items-center">
                            <input
                              autoFocus
                              value={declineNote}
                              onChange={(e) => setDeclineNote(e.target.value)}
                              placeholder="Reason for declining (optional, staff will see it)"
                              className="flex-1 rounded-full border border-[#E6DDD0] bg-white px-4 py-2 text-sm outline-none focus:border-[#C2410C]"
                            />
                            <div className="flex gap-2">
                              <button
                                disabled={busy}
                                onClick={() => updateRequest(r, "Declined", declineNote)}
                                className="rounded-full bg-[#C2410C] px-4 py-2 text-sm font-medium text-white cursor-pointer disabled:opacity-50"
                              >
                                Confirm decline
                              </button>
                              <button
                                onClick={() => setDeclineFor(null)}
                                className="rounded-full border border-[#E6DDD0] bg-white px-4 py-2 text-sm font-medium text-[#3D342B] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          {/* ================= SUPPLIERS TAB (SEARCH + LOCATION FILTER + CARDS / TABLE TOGGLE) ================= */}
          {activeTab === "suppliers" && (
            <section className="rounded-3xl">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
                <div>
                  <h1 className="text-2xl font-bold text-[#1F1A14]">
                    Suppliers
                  </h1>
                  <p className="cr-desc text-sm text-[#6B6056] mt-0.5">
                    Manage partner garment manufacturers and wholesale
                    distributors.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center bg-[#FFFFFF] border border-[#E6DDD0] rounded-full p-0.5">
                    <button
                      onClick={() => setSupplierViewMode("grid")}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer ${supplierViewMode === "grid"
                        ? "bg-[#0C0A07] text-white font-semibold"
                        : "text-[#6B6056] hover:text-[#1F1A14]"
                        }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                      <span>Cards</span>
                    </button>
                    <button
                      onClick={() => setSupplierViewMode("table")}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer ${supplierViewMode === "table"
                        ? "bg-[#0C0A07] text-white font-semibold"
                        : "text-[#6B6056] hover:text-[#1F1A14]"
                        }`}
                    >
                      <List className="w-3.5 h-3.5" />
                      <span>Table</span>
                    </button>
                  </div>

                  <button
                    onClick={openCreateSupplierModal}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#238478] text-white text-sm font-medium hover:bg-[#1C6B61] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>New Supplier</span>
                  </button>

                  <RefreshIconButton onClick={loadAllData} loading={loading} />
                </div>
              </div>

              {/* Search + Location Filter */}
              <div className="mb-5 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="relative w-full sm:w-80">
                  <Search className="w-4 h-4 text-[#7A6F64] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={supplierSearch}
                    onChange={(e) => setSupplierSearch(e.target.value)}
                    placeholder="Search name, email, contact, address, ID..."
                    className="w-full pl-9 pr-4 py-2 rounded-full bg-[#FFFFFF] border border-[#E6DDD0] text-sm text-[#1F1A14] placeholder:text-[#7A6F64] focus:outline-none focus:border-[#2A9D8F]"
                  />
                </div>
                <div className="inline-flex items-center gap-1.5 bg-[#FFFFFF] border border-[#E6DDD0] rounded-full px-3 py-2">
                  <MapPin className="w-3.5 h-3.5 text-[#1F7A6F]" />
                  <select
                    value={supplierLocation}
                    onChange={(e) => setSupplierLocation(e.target.value)}
                    aria-label="Filter by location"
                    className="bg-transparent text-xs font-semibold text-[#1F1A14] focus:outline-none cursor-pointer"
                  >
                    <option value="all">All Locations</option>
                    {supplierLocationOptions.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
                {(supplierSearch.trim() !== "" ||
                  supplierLocation !== "all") && (
                    <button
                      onClick={() => {
                        setSupplierSearch("");
                        setSupplierLocation("all");
                      }}
                      className="px-3 py-1.5 rounded-full text-xs font-medium text-[#C4532F] bg-[#FDE8E4] hover:bg-[#FAD6CF] cursor-pointer self-start sm:self-auto"
                    >
                      Reset Filters
                    </button>
                  )}
              </div>

              {suppliers.length === 0 ? (
                <div className="bg-white/60 backdrop-blur-xl border border-white/70 rounded-2xl p-8 text-center text-sm text-[#6B6056] shadow-[0_8px_30px_rgba(31,26,20,0.06),inset_0_1px_0_rgba(255,255,255,0.8)]">
                  No suppliers found.
                </div>
              ) : filteredSuppliers.length === 0 ? (
                <div className="bg-white/60 backdrop-blur-xl border border-white/70 rounded-2xl p-8 text-center text-sm text-[#6B6056] shadow-[0_8px_30px_rgba(31,26,20,0.06),inset_0_1px_0_rgba(255,255,255,0.8)]">
                  No suppliers match your search or location filter.
                </div>
              ) : supplierViewMode === "table" ? (
                <div className="bg-white/60 backdrop-blur-xl border border-white/70 rounded-2xl overflow-x-auto shadow-[0_8px_30px_rgba(31,26,20,0.06),inset_0_1px_0_rgba(255,255,255,0.8)]">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#EFE8DC] text-xs uppercase text-[#6B6056]">
                        <th className="py-3.5 px-4">ID</th>
                        <th className="py-3.5 px-4">Supplier Name</th>
                        <th className="py-3.5 px-4">Contact Number</th>
                        <th className="py-3.5 px-4">Email</th>
                        <th className="py-3.5 px-4">Address</th>
                        <th className="py-3.5 px-4">Status</th>
                        <TimestampHeaders />
                        <th className="py-3.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE8DC]">
                      {filteredSuppliers.map((sup) => (
                        <tr
                          key={sup.supplier_id}
                          onClick={() =>
                            setViewTarget({ kind: "supplier", item: sup })
                          }
                          className="hover:bg-[#FAF6F0] cursor-pointer"
                        >
                          <td className="py-3.5 px-4 font-semibold text-[#6B6056]">
                            #{sup.supplier_id}
                          </td>
                          <td className="py-3.5 px-4 font-bold text-[#1F1A14]">
                            {sup.supplier_name}
                          </td>
                          <td className="py-3.5 px-4 text-[#3D342B]">
                            {getSupplierContact(sup) || "—"}
                          </td>
                          <td className="py-3.5 px-4 text-[#3D342B]">
                            {getSupplierEmail(sup) || "—"}
                          </td>
                          <td className="py-3.5 px-4 text-[#6B6056]">
                            {getSupplierAddress(sup) || "—"}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${getActiveStatusClasses(sup.supplier_status)}`}
                            >
                              {sup.supplier_status || "Active"}
                            </span>
                          </td>
                          <TimestampCells record={sup} />
                          <td
                            className="py-3.5 px-4 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              onClick={() =>
                                setViewTarget({ kind: "supplier", item: sup })
                              }
                              title="View Details"
                              className="p-1.5 text-[#5A5047] hover:text-[#1F1A14] cursor-pointer"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => openEditSupplierModal(sup)}
                              title="Edit Supplier"
                              className="p-1.5 text-[#5A5047] hover:text-[#1F7A6F] cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteSupplier(sup)}
                              title="Delete Supplier"
                              className="p-1.5 text-[#5A5047] hover:text-[#C4532F] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredSuppliers.map((sup) => {
                    const contact = getSupplierContact(sup);
                    const email = getSupplierEmail(sup);
                    const address = getSupplierAddress(sup);
                    return (
                      <div
                        key={sup.supplier_id}
                        onClick={() =>
                          setViewTarget({ kind: "supplier", item: sup })
                        }
                        className="bg-white/70 border border-white/70 rounded-2xl p-5 flex flex-col justify-between gap-3 cursor-pointer hover:border-[#C7C1A2] transition-colors"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <div className="flex items-center gap-2 text-[#1F7A6F]">
                              <Truck className="w-4 h-4" />
                              <span className="text-xs font-semibold uppercase">
                                Supplier #{sup.supplier_id}
                              </span>
                            </div>
                            <div
                              className="flex items-center gap-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                onClick={() =>
                                  setViewTarget({ kind: "supplier", item: sup })
                                }
                                title="View Details"
                                className="p-1.5 rounded-full text-[#5A5047] hover:text-[#1F1A14] hover:bg-[#EFE7DB] cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => openEditSupplierModal(sup)}
                                title="Edit Supplier"
                                className="p-1.5 rounded-full text-[#5A5047] hover:text-[#1F7A6F] hover:bg-[#DDEFEC] cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteSupplier(sup)}
                                title="Delete Supplier"
                                className="p-1.5 rounded-full text-[#5A5047] hover:text-[#C4532F] hover:bg-[#FDE8E4] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <h3 className="text-base font-bold text-[#1F1A14]">
                            {sup.supplier_name}
                          </h3>
                          <p className="text-xs text-[#6B6056] mt-1">
                            {[contact, email].filter(Boolean).join(" · ") ||
                              "No contact info"}
                          </p>
                          {address && (
                            <p className="text-xs text-[#7A6F64] mt-1">
                              {address}
                            </p>
                          )}
                        </div>
                        <div className="pt-2 border-t border-[#EFE8DC]">
                          <TimestampFooter record={sup} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* ================= EMPLOYEES TAB (SEARCH + ROLE/STATUS FILTERS + CARDS / TABLE TOGGLE) ================= */}
          {activeTab === "employees" && (
            <section className="rounded-3xl">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
                <div>
                  <h1 className="text-2xl font-bold text-[#1F1A14]">
                    Store Employees
                  </h1>
                  <p className="cr-desc text-sm text-[#6B6056] mt-0.5">
                    Manage authorized inventory staff and rack supervisors.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center bg-[#FFFFFF] border border-[#E6DDD0] rounded-full p-0.5">
                    <button
                      onClick={() => setEmployeeViewMode("grid")}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer ${employeeViewMode === "grid"
                        ? "bg-[#0C0A07] text-white font-semibold"
                        : "text-[#6B6056] hover:text-[#1F1A14]"
                        }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                      <span>Cards</span>
                    </button>
                    <button
                      onClick={() => setEmployeeViewMode("table")}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer ${employeeViewMode === "table"
                        ? "bg-[#0C0A07] text-white font-semibold"
                        : "text-[#6B6056] hover:text-[#1F1A14]"
                        }`}
                    >
                      <List className="w-3.5 h-3.5" />
                      <span>Table</span>
                    </button>
                  </div>

                  <button
                    onClick={openCreateEmployeeModal}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#238478] text-white text-sm font-medium hover:bg-[#1C6B61] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>New Employee</span>
                  </button>

                  <RefreshIconButton onClick={loadAllData} loading={loading} />
                </div>
              </div>

              {/* Search + Role + Status Filters */}
              <div className="mb-5 flex flex-col lg:flex-row lg:items-center gap-3">
                <div className="relative w-full lg:w-80">
                  <Search className="w-4 h-4 text-[#7A6F64] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={employeeSearch}
                    onChange={(e) => setEmployeeSearch(e.target.value)}
                    placeholder="Search name, email, contact, ID..."
                    className="w-full pl-9 pr-4 py-2 rounded-full bg-[#FFFFFF] border border-[#E6DDD0] text-sm text-[#1F1A14] placeholder:text-[#7A6F64] focus:outline-none focus:border-[#2A9D8F]"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1.5 bg-[#FFFFFF] border border-[#E6DDD0] rounded-full px-3 py-2">
                    <Filter className="w-3.5 h-3.5 text-[#1F7A6F]" />
                    <select
                      value={employeeRoleFilter}
                      onChange={(e) => setEmployeeRoleFilter(e.target.value)}
                      aria-label="Filter by role"
                      className="bg-transparent text-xs font-semibold text-[#1F1A14] focus:outline-none cursor-pointer"
                    >
                      <option value="all">All Roles</option>
                      {employeeRoleFilterOptions.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>

                  {(
                    [
                      { key: "all", label: "All" },
                      { key: "Active", label: "Active" },
                      { key: "Inactive", label: "Inactive" },
                    ] as const
                  ).map((pill) => (
                    <button
                      key={pill.key}
                      onClick={() => setEmployeeStatusFilter(pill.key)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${employeeStatusFilter === pill.key
                        ? "bg-[#238478] text-white"
                        : "bg-[#FFFFFF] text-[#5A5047] border border-[#E6DDD0] hover:bg-[#FAF6F0]"
                        }`}
                    >
                      {pill.label}
                    </button>
                  ))}

                  {(employeeSearch.trim() !== "" ||
                    employeeRoleFilter !== "all" ||
                    employeeStatusFilter !== "all") && (
                      <button
                        onClick={() => {
                          setEmployeeSearch("");
                          setEmployeeRoleFilter("all");
                          setEmployeeStatusFilter("all");
                        }}
                        className="px-3 py-1.5 rounded-full text-xs font-medium text-[#C4532F] bg-[#FDE8E4] hover:bg-[#FAD6CF] cursor-pointer"
                      >
                        Reset Filters
                      </button>
                    )}
                </div>
              </div>

              {employees.length === 0 ? (
                <p className="text-sm text-[#6B6056]">
                  No employee records loaded.
                </p>
              ) : filteredEmployees.length === 0 ? (
                <div className="bg-white/60 backdrop-blur-xl border border-white/70 rounded-2xl p-8 text-center text-sm text-[#6B6056] shadow-[0_8px_30px_rgba(31,26,20,0.06),inset_0_1px_0_rgba(255,255,255,0.8)]">
                  No employees match your search or filters.
                </div>
              ) : employeeViewMode === "table" ? (
                <div className="bg-white/60 backdrop-blur-xl border border-white/70 rounded-2xl overflow-x-auto shadow-[0_8px_30px_rgba(31,26,20,0.06),inset_0_1px_0_rgba(255,255,255,0.8)]">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#EFE8DC] text-xs uppercase text-[#6B6056]">
                        <th className="py-3.5 px-4">ID</th>
                        <th className="py-3.5 px-4">Full Name</th>
                        <th className="py-3.5 px-4">Role / Position</th>
                        <th className="py-3.5 px-4">Email</th>
                        <th className="py-3.5 px-4">Contact Number</th>
                        <th className="py-3.5 px-4">Status</th>
                        <TimestampHeaders />
                        <th className="py-3.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE8DC]">
                      {filteredEmployees.map((emp) => (
                        <tr
                          key={emp.employee_id}
                          onClick={() =>
                            setViewTarget({ kind: "employee", item: emp })
                          }
                          className="hover:bg-[#FAF6F0] cursor-pointer"
                        >
                          <td className="py-3.5 px-4 font-semibold text-[#6B6056]">
                            #{emp.employee_id}
                          </td>
                          <td className="py-3.5 px-4 font-bold text-[#1F1A14]">
                            {getEmployeeFullName(emp)}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#E3F3F0] text-[#1F7A6F]">
                              {getEmployeeRole(emp)}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-[#3D342B]">
                            {getEmployeeEmail(emp) || "—"}
                          </td>
                          <td className="py-3.5 px-4 text-[#3D342B]">
                            {getEmployeeContact(emp) || "—"}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${getActiveStatusClasses(getEmployeeStatus(emp))}`}
                            >
                              {getEmployeeStatus(emp)}
                            </span>
                          </td>
                          <TimestampCells record={emp} />
                          <td
                            className="py-3.5 px-4 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              onClick={() =>
                                setViewTarget({ kind: "employee", item: emp })
                              }
                              title="View Details"
                              className="p-1.5 text-[#5A5047] hover:text-[#1F1A14] cursor-pointer"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => openEditEmployeeModal(emp)}
                              title="Edit Employee"
                              className="p-1.5 text-[#5A5047] hover:text-[#1F7A6F] cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteEmployee(emp)}
                              title="Delete Employee"
                              className="p-1.5 text-[#5A5047] hover:text-[#C4532F] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredEmployees.map((emp) => {
                    const fullName = getEmployeeFullName(emp);
                    const role = getEmployeeRole(emp);
                    const email = getEmployeeEmail(emp);
                    const contact = getEmployeeContact(emp);
                    const status = getEmployeeStatus(emp);
                    return (
                      <div
                        key={emp.employee_id}
                        onClick={() =>
                          setViewTarget({ kind: "employee", item: emp })
                        }
                        className="bg-white/70 border border-white/70 rounded-2xl p-5 flex flex-col justify-between gap-3 cursor-pointer hover:border-[#C7C1A2] transition-colors"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <div className="flex items-center gap-2 text-[#1F7A6F]">
                              <Users className="w-4 h-4" />
                              <span className="text-xs font-semibold uppercase">
                                {role}
                              </span>
                            </div>
                            <div
                              className="flex items-center gap-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                onClick={() =>
                                  setViewTarget({ kind: "employee", item: emp })
                                }
                                title="View Details"
                                className="p-1.5 rounded-full text-[#5A5047] hover:text-[#1F1A14] hover:bg-[#EFE7DB] cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => openEditEmployeeModal(emp)}
                                title="Edit Employee"
                                className="p-1.5 rounded-full text-[#5A5047] hover:text-[#1F7A6F] hover:bg-[#DDEFEC] cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteEmployee(emp)}
                                title="Delete Employee"
                                className="p-1.5 rounded-full text-[#5A5047] hover:text-[#C4532F] hover:bg-[#FDE8E4] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <h3 className="text-base font-bold text-[#1F1A14]">
                            {fullName}
                          </h3>
                          <p className="text-xs text-[#6B6056] mt-1">
                            {[email, contact].filter(Boolean).join(" · ") ||
                              "No contact info"}
                          </p>
                          <span
                            className={`inline-block mt-2 px-2.5 py-0.5 rounded-full text-xs font-semibold ${getActiveStatusClasses(status)}`}
                          >
                            {status}
                          </span>
                        </div>
                        <div className="pt-2 border-t border-[#EFE8DC]">
                          <TimestampFooter record={emp} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </main>
      )}

      {/* ================= FOOTER ================= */}
      <footer className="mt-auto border-t border-[#E8DCC4] bg-[#F8F1E3]/80 backdrop-blur-xl">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-5 text-center text-xs sm:text-sm font-medium text-[#6B6056]">
          &copy; 2026, CloThRACK
        </div>
      </footer>

      {/* ================= MODAL: CUSTOMIZE 4 OVERVIEW VIDEOS ================= */}
      {videoModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0C0A07]/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white/75 backdrop-blur-2xl backdrop-saturate-150 border border-white/70 rounded-3xl max-w-xl w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#EFE8DC]">
              <h2 className="text-lg font-bold text-[#1F1A14]">
                Customize 4 Store Video Reels
              </h2>
              <button
                onClick={() => setVideoModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-[#EFE7DB] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveVideos} className="mt-4 space-y-3.5">
              <div className="max-h-[60vh] overflow-y-auto space-y-3 pr-1">
                {videoDrafts.map((vid, idx) => (
                  <div
                    key={vid.id}
                    className="p-3.5 rounded-2xl bg-[#FAF6F0] border border-[#E6DDD0] space-y-2"
                  >
                    <p className="text-xs font-bold uppercase tracking-wider text-[#1F7A6F]">
                      Video 0{vid.id}
                    </p>
                    <input
                      type="text"
                      value={vid.src}
                      onChange={(e) => {
                        const next = [...videoDrafts];
                        next[idx] = { ...vid, src: e.target.value };
                        setVideoDrafts(next);
                      }}
                      placeholder="/video1.mp4 or https://..."
                      className="w-full px-3 py-1.5 rounded-xl bg-white border border-[#D9CFC0] text-xs"
                    />
                  </div>
                ))}
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setVideoModalOpen(false)}
                  className="px-4 py-2 rounded-full text-sm font-medium text-[#5A5047] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full text-sm font-medium bg-[#FFE22E] text-[#0C0A07] cursor-pointer"
                >
                  Save Videos
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= FULLSCREEN IMAGE LIGHTBOX + ZOOM MODAL ================= */}
      {lightboxData && (
        <div
          onClick={() => setLightboxData(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex flex-col items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl flex items-center justify-between text-white mb-3 px-2"
          >
            <div>
              <h3 className="text-base font-bold">{lightboxData.title}</h3>
              {lightboxData.subtitle && (
                <p className="text-xs text-white/75">{lightboxData.subtitle}</p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setZoomLevel((z) => Math.max(1, z - 0.5))}
                title="Zoom Out"
                className="p-2 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold min-w-[44px] text-center">
                {Math.round(zoomLevel * 100)}%
              </span>
              <button
                onClick={() => setZoomLevel((z) => Math.min(3, z + 0.5))}
                title="Zoom In"
                className="p-2 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                onClick={() => setZoomLevel(1)}
                title="Reset Zoom"
                className="p-2 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                onClick={() => setLightboxData(null)}
                title="Close (Esc)"
                className="p-2 rounded-full bg-white/20 hover:bg-white/30 text-white cursor-pointer ml-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            onClick={(e) => {
              e.stopPropagation();
              setZoomLevel((z) => (z === 1 ? 1.75 : 1));
            }}
            className="max-w-4xl max-h-[80vh] overflow-auto rounded-2xl bg-[#0C0A07] border border-white/15 flex items-center justify-center p-2 cursor-zoom-in"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxData.url}
              alt={lightboxData.title}
              style={{
                transform: `scale(${zoomLevel})`,
                transformOrigin: "center center",
              }}
              className="max-h-[75vh] w-auto object-contain transition-transform duration-200 select-none"
            />
          </div>
        </div>
      )}

      {/* ================= MODAL: CREATE / EDIT PRODUCT ================= */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0C0A07]/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white/75 backdrop-blur-2xl backdrop-saturate-150 border border-white/70 rounded-3xl max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#EFE8DC]">
              <h2 className="text-lg font-bold text-[#1F1A14]">
                {editingProduct ? "Edit Product" : "New Product"}
              </h2>
              <button
                onClick={() => setProductModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-[#EFE7DB] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={productForm.product_name}
                    onChange={(e) =>
                      setProductForm({
                        ...productForm,
                        product_name: e.target.value,
                      })
                    }
                    placeholder="e.g., Slim Fit Denim Jeans"
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                    Category *
                  </label>
                  <SearchableCombobox
                    options={categoryOptions}
                    value={productForm.category_id}
                    onChange={(val) =>
                      setProductForm({ ...productForm, category_id: val })
                    }
                    placeholder="Search category..."
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                  Supplier{" "}
                  <span className="font-normal text-[#7A6F64]">(Optional)</span>
                </label>
                <SearchableCombobox
                  options={[
                    { value: "", label: "— No supplier —" },
                    ...supplierOptions,
                  ]}
                  value={productForm.supplier_id}
                  onChange={(val) =>
                    setProductForm({ ...productForm, supplier_id: val })
                  }
                  placeholder="Search supplier..."
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                    Brand{" "}
                    <span className="font-normal text-[#7A6F64]">
                      (Optional)
                    </span>
                  </label>
                  <input
                    type="text"
                    value={productForm.product_brand}
                    onChange={(e) =>
                      setProductForm({
                        ...productForm,
                        product_brand: e.target.value,
                      })
                    }
                    placeholder="Leave blank if in-house brand"
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                    Unit Price (₱){" "}
                    <span className="font-normal text-[#7A6F64]">
                      (Optional)
                    </span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={productForm.product_price}
                    onChange={(e) =>
                      setProductForm({
                        ...productForm,
                        product_price: e.target.value,
                      })
                    }
                    placeholder="e.g., 799.00"
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                    Type
                  </label>
                  <input
                    type="text"
                    value={productForm.product_type}
                    onChange={(e) =>
                      setProductForm({
                        ...productForm,
                        product_type: e.target.value,
                      })
                    }
                    placeholder="Top / Denim"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                    Gender
                  </label>
                  <select
                    value={productForm.product_gender}
                    onChange={(e) =>
                      setProductForm({
                        ...productForm,
                        product_gender: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                  >
                    <option value="Unisex">Unisex</option>
                    <option value="Women">Women</option>
                    <option value="Men">Men</option>
                    <option value="Kids">Kids</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                    Age Group
                  </label>
                  <select
                    value={productForm.product_age_group}
                    onChange={(e) =>
                      setProductForm({
                        ...productForm,
                        product_age_group: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                  >
                    <option value="Adult">Adult</option>
                    <option value="Teen">Teen</option>
                    <option value="Kids">Kids</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-[#5A5047]">
                    Default Product Image{" "}
                    <span className="font-normal text-[#7A6F64]">(Optional)</span>
                  </label>

                  <div className="inline-flex items-center bg-[#FAF6F0] border border-[#D9CFC0] rounded-full p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setProductImageMode("path")}
                      className={`px-2.5 py-0.5 rounded-full font-medium transition-colors cursor-pointer ${productImageMode === "path"
                        ? "bg-[#238478] text-white"
                        : "text-[#5A5047] hover:text-[#1F1A14]"
                        }`}
                    >
                      Path / URL
                    </button>
                    <button
                      type="button"
                      onClick={() => setProductImageMode("file")}
                      className={`px-2.5 py-0.5 rounded-full font-medium transition-colors cursor-pointer ${productImageMode === "file"
                        ? "bg-[#238478] text-white"
                        : "text-[#5A5047] hover:text-[#1F1A14]"
                        }`}
                    >
                      Upload File
                    </button>
                  </div>
                </div>

                {productImageMode === "path" ? (
                  <div className="space-y-1.5">
                    <div className="relative">
                      <ImageIcon className="w-4 h-4 text-[#7A6F64] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={
                          productForm.product_image.startsWith("data:")
                            ? ""
                            : productForm.product_image
                        }
                        onChange={(e) =>
                          setProductForm({
                            ...productForm,
                            product_image: e.target.value,
                          })
                        }
                        placeholder="/products/denim-jeans.png or https://..."
                        className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#7A6F64]">
                      <span>
                        Put files in{" "}
                        <code className="text-[#1F1A14]">public/products/</code>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setProductForm({
                            ...productForm,
                            product_image: `/products/${toAssetSlug(
                              productForm.product_name,
                              "product"
                            )}.png`,
                          })
                        }
                        className="font-semibold text-[#1F7A6F] hover:underline cursor-pointer"
                      >
                        Use /products/
                        {toAssetSlug(productForm.product_name, "product")}.png
                      </button>
                    </div>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center gap-1 px-4 py-3 rounded-xl bg-white border border-dashed border-[#D9CFC0] hover:border-[#2A9D8F] cursor-pointer transition-colors">
                    <Upload className="w-4 h-4 text-[#1F7A6F]" />
                    <span className="text-xs font-medium text-[#1F1A14]">
                      Choose an image from your device (PNG, JPG, WEBP, SVG)
                    </span>
                    <span className="text-[11px] text-[#7A6F64]">
                      Max 1.5 MB · Saved locally for this product
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handleLocalImageSelect(
                          e,
                          (dataUrl) =>
                            setProductForm((prev) => ({
                              ...prev,
                              product_image: dataUrl,
                            })),
                          "products"
                        )
                      }
                      className="hidden"
                    />
                  </label>
                )}

                {productForm.product_image && (
                  <div className="flex items-center justify-between gap-3 p-2 rounded-xl bg-[#FAF6F0] border border-[#E6DDD0]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={productForm.product_image}
                        alt="Product preview"
                        className="w-11 h-11 rounded-lg object-contain bg-white border border-[#E6DDD0] shrink-0"
                      />
                      <span className="text-xs text-[#5A5047] truncate">
                        {productForm.product_image.startsWith("data:")
                          ? "Uploaded local image file"
                          : productForm.product_image}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setProductForm({ ...productForm, product_image: "" })
                      }
                      className="px-2.5 py-1 rounded-full text-[11px] font-medium text-[#C4532F] hover:bg-[#FDE8E4] cursor-pointer shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="px-4 py-2 rounded-full text-sm font-medium text-[#5A5047] hover:bg-[#EFE7DB] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-full text-sm font-medium bg-[#FFE22E] text-[#0C0A07] hover:bg-[#FFF06B] disabled:opacity-50 cursor-pointer"
                >
                  {submitting
                    ? "Saving..."
                    : editingProduct
                      ? "Update Product"
                      : "Create Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: CREATE / EDIT CATEGORY ================= */}
      {categoryModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0C0A07]/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white/75 backdrop-blur-2xl backdrop-saturate-150 border border-white/70 rounded-3xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#EFE8DC]">
              <h2 className="text-lg font-bold text-[#1F1A14]">
                {editingCategory ? "Edit Category" : "New Category"}
              </h2>
              <button
                onClick={closeCategoryModal}
                className="p-1.5 rounded-full hover:bg-[#EFE7DB] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                  Category Name *
                </label>
                <input
                  type="text"
                  required
                  value={categoryForm.category_name}
                  onChange={(e) =>
                    setCategoryForm({
                      ...categoryForm,
                      category_name: e.target.value,
                    })
                  }
                  placeholder="e.g., Jeans"
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                  Description / Rack Zone{" "}
                  <span className="font-normal text-[#7A6F64]">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={categoryForm.category_description}
                  onChange={(e) =>
                    setCategoryForm({
                      ...categoryForm,
                      category_description: e.target.value,
                    })
                  }
                  placeholder="e.g., Denim wall, Zone B"
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-[#5A5047]">
                    Category Image{" "}
                    <span className="font-normal text-[#7A6F64]">(Optional)</span>
                  </label>

                  <div className="inline-flex items-center bg-[#FAF6F0] border border-[#D9CFC0] rounded-full p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setCategoryImageMode("path")}
                      className={`px-2.5 py-0.5 rounded-full font-medium transition-colors cursor-pointer ${categoryImageMode === "path"
                        ? "bg-[#238478] text-white"
                        : "text-[#5A5047] hover:text-[#1F1A14]"
                        }`}
                    >
                      Path / URL
                    </button>
                    <button
                      type="button"
                      onClick={() => setCategoryImageMode("file")}
                      className={`px-2.5 py-0.5 rounded-full font-medium transition-colors cursor-pointer ${categoryImageMode === "file"
                        ? "bg-[#238478] text-white"
                        : "text-[#5A5047] hover:text-[#1F1A14]"
                        }`}
                    >
                      Upload File
                    </button>
                  </div>
                </div>

                {categoryImageMode === "path" ? (
                  <div className="space-y-1.5">
                    <div className="relative">
                      <ImageIcon className="w-4 h-4 text-[#7A6F64] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={
                          categoryForm.category_image.startsWith("data:")
                            ? ""
                            : categoryForm.category_image
                        }
                        onChange={(e) =>
                          setCategoryForm({
                            ...categoryForm,
                            category_image: e.target.value,
                          })
                        }
                        placeholder="/categories/trousers.png or https://..."
                        className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#7A6F64]">
                      <span>
                        Put files in{" "}
                        <code className="text-[#1F1A14]">
                          public/categories/
                        </code>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCategoryForm({
                            ...categoryForm,
                            category_image: `/categories/${toAssetSlug(
                              categoryForm.category_name,
                              "category"
                            )}.png`,
                          })
                        }
                        className="font-semibold text-[#1F7A6F] hover:underline cursor-pointer"
                      >
                        Use /categories/
                        {toAssetSlug(categoryForm.category_name, "category")}
                        .png
                      </button>
                    </div>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center gap-1 px-4 py-3 rounded-xl bg-white border border-dashed border-[#D9CFC0] hover:border-[#2A9D8F] cursor-pointer transition-colors">
                    <Upload className="w-4 h-4 text-[#1F7A6F]" />
                    <span className="text-xs font-medium text-[#1F1A14]">
                      Choose an image from your device (PNG, JPG, WEBP, SVG)
                    </span>
                    <span className="text-[11px] text-[#7A6F64]">
                      Max 1.5 MB · Saved locally for this category
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handleLocalImageSelect(
                          e,
                          (dataUrl) =>
                            setCategoryForm((prev) => ({
                              ...prev,
                              category_image: dataUrl,
                            })),
                          "categories"
                        )
                      }
                      className="hidden"
                    />
                  </label>
                )}

                {categoryForm.category_image && (
                  <div className="flex items-center justify-between gap-3 p-2 rounded-xl bg-[#FAF6F0] border border-[#E6DDD0]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={categoryForm.category_image}
                        alt="Category preview"
                        className="w-11 h-11 rounded-lg object-contain bg-white border border-[#E6DDD0] shrink-0"
                      />
                      <span className="text-xs text-[#5A5047] truncate">
                        {categoryForm.category_image.startsWith("data:")
                          ? "Uploaded local image file"
                          : categoryForm.category_image}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setCategoryForm({ ...categoryForm, category_image: "" })
                      }
                      className="px-2.5 py-1 rounded-full text-[11px] font-medium text-[#C4532F] hover:bg-[#FDE8E4] cursor-pointer shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={closeCategoryModal}
                  className="px-4 py-2 rounded-full text-sm font-medium text-[#5A5047] hover:bg-[#EFE7DB] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-full text-sm font-medium bg-[#FFE22E] text-[#0C0A07] hover:bg-[#FFF06B] disabled:opacity-50 cursor-pointer"
                >
                  {submitting
                    ? "Saving..."
                    : editingCategory
                      ? "Update Category"
                      : "Create Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: ADD / EDIT SIZE & COLOR VARIANT ================= */}
      {variantModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0C0A07]/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white/75 backdrop-blur-2xl backdrop-saturate-150 border border-white/70 rounded-3xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#EFE8DC]">
              <h2 className="text-lg font-bold text-[#1F1A14]">
                {editingVariant
                  ? "Edit Size & Color Variant"
                  : "Add Size & Color Variant"}
              </h2>
              <button
                onClick={() => setVariantModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-[#EFE7DB] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveVariant} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                  Product *
                </label>
                <SearchableCombobox
                  options={productOptions}
                  value={variantForm.product_id}
                  onChange={(val) =>
                    setVariantForm({ ...variantForm, product_id: val })
                  }
                  placeholder="Search product..."
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                    Size Option *
                  </label>
                  <SearchableCombobox
                    options={sizeOptions}
                    value={variantForm.size_id}
                    onChange={(val) =>
                      setVariantForm({ ...variantForm, size_id: val })
                    }
                    placeholder="Search or add size..."
                    allowCreate
                    createLabelPrefix="Add size"
                    onCreateNew={(text) => createSizeDirect(text)}
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                    Colorway *
                  </label>
                  <SearchableCombobox
                    options={colorOptions}
                    value={variantForm.color_id}
                    onChange={(val) =>
                      setVariantForm({ ...variantForm, color_id: val })
                    }
                    placeholder="Search or add color..."
                    allowCreate
                    createLabelPrefix="Add color"
                    onCreateNew={(text) => createColorDirect(text)}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                    Shelf / Rack Location *
                  </label>
                  <input
                    type="text"
                    required
                    value={variantForm.variant_location}
                    onChange={(e) =>
                      setVariantForm({
                        ...variantForm,
                        variant_location: e.target.value,
                      })
                    }
                    placeholder="e.g., Shelf B3"
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                    Stock Quantity *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={variantForm.variant_stock_quantity}
                    onChange={(e) =>
                      setVariantForm({
                        ...variantForm,
                        variant_stock_quantity: e.target.value,
                      })
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-[#5A5047]">
                    Colorway Image{" "}
                    <span className="font-normal text-[#7A6F64]">
                      (Switches photo on color click)
                    </span>
                  </label>

                  <div className="inline-flex items-center bg-[#FAF6F0] border border-[#D9CFC0] rounded-full p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setVariantImageMode("path")}
                      className={`px-2.5 py-0.5 rounded-full font-medium transition-colors cursor-pointer ${variantImageMode === "path"
                        ? "bg-[#238478] text-white"
                        : "text-[#5A5047] hover:text-[#1F1A14]"
                        }`}
                    >
                      Path / URL
                    </button>
                    <button
                      type="button"
                      onClick={() => setVariantImageMode("file")}
                      className={`px-2.5 py-0.5 rounded-full font-medium transition-colors cursor-pointer ${variantImageMode === "file"
                        ? "bg-[#238478] text-white"
                        : "text-[#5A5047] hover:text-[#1F1A14]"
                        }`}
                    >
                      Upload File
                    </button>
                  </div>
                </div>

                {variantImageMode === "path" ? (
                  <div className="space-y-1.5">
                    <div className="relative">
                      <ImageIcon className="w-4 h-4 text-[#7A6F64] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={
                          variantForm.variant_image.startsWith("data:")
                            ? ""
                            : variantForm.variant_image
                        }
                        onChange={(e) =>
                          setVariantForm({
                            ...variantForm,
                            variant_image: e.target.value,
                          })
                        }
                        placeholder="/variants/jeans-navy.png or https://..."
                        className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#7A6F64]">
                      <span>
                        Put files in{" "}
                        <code className="text-[#1F1A14]">public/variants/</code>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const prodName =
                            products.find(
                              (p) =>
                                String(p.product_id) === variantForm.product_id
                            )?.product_name || "item";
                          const colorName =
                            colors.find(
                              (c) => String(c.color_id) === variantForm.color_id
                            )?.color_name || "color";
                          setVariantForm({
                            ...variantForm,
                            variant_image: `/variants/${toAssetSlug(
                              `${prodName}-${colorName}`,
                              "variant"
                            )}.png`,
                          });
                        }}
                        className="font-semibold text-[#1F7A6F] hover:underline cursor-pointer"
                      >
                        Auto-fill /variants/ path
                      </button>
                    </div>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center gap-1 px-4 py-3 rounded-xl bg-white border border-dashed border-[#D9CFC0] hover:border-[#2A9D8F] cursor-pointer transition-colors">
                    <Upload className="w-4 h-4 text-[#1F7A6F]" />
                    <span className="text-xs font-medium text-[#1F1A14]">
                      Choose an image from your device (PNG, JPG, WEBP, SVG)
                    </span>
                    <span className="text-[11px] text-[#7A6F64]">
                      Max 1.5 MB · Saved locally for this colorway
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handleLocalImageSelect(
                          e,
                          (dataUrl) =>
                            setVariantForm((prev) => ({
                              ...prev,
                              variant_image: dataUrl,
                            })),
                          "variants"
                        )
                      }
                      className="hidden"
                    />
                  </label>
                )}

                {variantForm.variant_image && (
                  <div className="flex items-center justify-between gap-3 p-2 rounded-xl bg-[#FAF6F0] border border-[#E6DDD0]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={variantForm.variant_image}
                        alt="Colorway preview"
                        className="w-11 h-11 rounded-lg object-contain bg-white border border-[#E6DDD0] shrink-0"
                      />
                      <span className="text-xs text-[#5A5047] truncate">
                        {variantForm.variant_image.startsWith("data:")
                          ? "Uploaded local image file"
                          : variantForm.variant_image}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setVariantForm({ ...variantForm, variant_image: "" })
                      }
                      className="px-2.5 py-1 rounded-full text-[11px] font-medium text-[#C4532F] hover:bg-[#FDE8E4] cursor-pointer shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setVariantModalOpen(false)}
                  className="px-4 py-2 rounded-full text-sm font-medium text-[#5A5047] hover:bg-[#EFE7DB] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-full text-sm font-medium bg-[#FFE22E] text-[#0C0A07] hover:bg-[#FFF06B] disabled:opacity-50 cursor-pointer"
                >
                  {submitting
                    ? "Saving..."
                    : editingVariant
                      ? "Save Changes"
                      : "Map Variant"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: MANAGE SIZES & COLORS (2-COLUMN CLEAN LAYOUT + AUTO COLOR RECOGNITION + INLINE FEEDBACK) ================= */}
      {attributesModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0C0A07]/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white/75 backdrop-blur-2xl backdrop-saturate-150 border border-white/70 rounded-3xl max-w-3xl w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#EFE8DC]">
              <div>
                <h2 className="text-lg font-bold text-[#1F1A14]">
                  Manage Sizes &amp; Colors
                </h2>
                <p className="text-xs text-[#6B6056]">
                  Type a color name (e.g., Khaki, Olive, Baby Blue) or enter a
                  #hex code to preview its swatch live.
                </p>
              </div>
              <button
                onClick={() => setAttributesModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-[#EFE7DB] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Inline Confirmation / Error Banner Inside Modal */}
            {attrFeedback && (
              <div
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center justify-between border ${attrFeedback.type === "success"
                  ? "bg-[#E3F3F0] text-[#1F7A6F] border-[#BFE3DE]"
                  : "bg-[#FDE8E4] text-[#B42318] border-[#F5C6BD]"
                  }`}
              >
                <span>{attrFeedback.text}</span>
                <button
                  type="button"
                  onClick={() => setAttrFeedback(null)}
                  className="p-0.5 hover:opacity-75 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* LEFT CARD: SIZES */}
              <div className="bg-[#FAF6F0] border border-[#E6DDD0] rounded-2xl p-4 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#1F7A6F] flex items-center gap-1.5">
                      <Ruler className="w-3.5 h-3.5" />
                      <span>Sizes</span>
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#E3F3F0] text-[#1F7A6F]">
                      {sizes.length} total
                    </span>
                  </div>

                  <form onSubmit={handleAddSize} className="space-y-2">
                    <div className="flex gap-2">
                      <select
                        value={newSizeCategory}
                        onChange={(e) => setNewSizeCategory(e.target.value)}
                        aria-label="Size Category"
                        className="px-3 py-2 rounded-xl bg-white border border-[#D9CFC0] text-xs font-medium text-[#3D342B] focus:outline-none focus:border-[#2A9D8F]"
                      >
                        <option value="Apparel">Apparel</option>
                        <option value="Bottoms">Bottoms</option>
                        <option value="Footwear">Footwear</option>
                        <option value="Free Size">Free Size</option>
                      </select>
                      <input
                        type="text"
                        value={newSizeName}
                        onChange={(e) => setNewSizeName(e.target.value)}
                        placeholder="e.g., S, M, L, XL, 32"
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submitting || !newSizeName.trim()}
                      className="w-full py-2 rounded-xl bg-[#238478] text-white text-xs font-semibold hover:bg-[#1C6B61] disabled:opacity-50 cursor-pointer"
                    >
                      + Add Size
                    </button>
                  </form>
                </div>

                <div className="pt-2 border-t border-[#E6DDD0]">
                  <p className="text-[11px] font-semibold text-[#6B6056] mb-2">
                    Available Sizes
                  </p>
                  <div className="max-h-40 overflow-y-auto flex flex-wrap gap-1.5 pr-1">
                    {sizes.length === 0 ? (
                      <span className="text-xs italic text-[#7A6F64]">
                        No sizes added yet.
                      </span>
                    ) : (
                      sizes.map((s) => (
                        <span
                          key={s.size_id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FFFFFF] border border-[#D9CFC0] text-[#1F1A14]"
                        >
                          <span>{resolveSizeLabel(s)}</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteSize(s.size_id)}
                            title="Remove Size"
                            className="text-[#7A6F64] hover:text-[#C4532F] cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* RIGHT CARD: COLORS WITH LIVE AUTO-RECOGNITION & HEX INPUT */}
              <div className="bg-[#FAF6F0] border border-[#E6DDD0] rounded-2xl p-4 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#1F7A6F] flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5" />
                      <span>Colors</span>
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#E3F3F0] text-[#1F7A6F]">
                      {colors.length} total
                    </span>
                  </div>

                  <form onSubmit={handleAddColor} className="space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={newColorHex}
                        onChange={(e) => {
                          setNewColorHex(e.target.value.toUpperCase());
                          setColorHexManuallyEdited(true);
                        }}
                        title="Pick Swatch Color"
                        className="w-10 h-9 p-0.5 rounded-xl bg-white border border-[#D9CFC0] cursor-pointer shrink-0"
                      />
                      <input
                        type="text"
                        value={newColorName}
                        onChange={(e) =>
                          handleColorNameInputChange(e.target.value)
                        }
                        placeholder="Color name (e.g., Khaki, Sage)"
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                      />
                      <input
                        type="text"
                        value={newColorHex}
                        onChange={(e) => {
                          const val = e.target.value;
                          setNewColorHex(val);
                          if (/^#[0-9A-Fa-f]{6}$/.test(val)) {
                            setColorHexManuallyEdited(true);
                          }
                        }}
                        placeholder="#C3B091"
                        maxLength={7}
                        title="Hex Color Code"
                        className="w-24 px-2.5 py-2 rounded-xl bg-white border border-[#D9CFC0] text-xs font-mono text-[#3D342B] focus:outline-none focus:border-[#2A9D8F]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submitting || !newColorName.trim()}
                      className="w-full py-2 rounded-xl bg-[#238478] text-white text-xs font-semibold hover:bg-[#1C6B61] disabled:opacity-50 cursor-pointer"
                    >
                      + Add Color
                    </button>
                  </form>
                </div>

                <div className="pt-2 border-t border-[#E6DDD0]">
                  <p className="text-[11px] font-semibold text-[#6B6056] mb-2">
                    Available Colors
                  </p>
                  <div className="max-h-40 overflow-y-auto flex flex-wrap gap-1.5 pr-1">
                    {colors.length === 0 ? (
                      <span className="text-xs italic text-[#7A6F64]">
                        No colors added yet.
                      </span>
                    ) : (
                      colors.map((c) => (
                        <span
                          key={c.color_id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-[#FFFFFF] border border-[#D9CFC0] text-[#1F1A14]"
                        >
                          <span
                            className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                            style={{ backgroundColor: resolveSwatchHex(c) }}
                          />
                          <span>{c.color_name}</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteColor(c.color_id)}
                            title="Remove Color"
                            className="text-[#7A6F64] hover:text-[#C4532F] cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: VIEW PRODUCT DETAILS (+ ALL VARIANTS) ================= */}
      {inspectProduct && (() => {
        const linkedSupplier = suppliers.find(
          (sp) => String(sp.supplier_id) === getProductSupplierId(inspectProduct)
        );
        const prodVariants = variantsByProduct.get(inspectProduct.product_id) || [];
        const detailRows: DetailRowItem[] = [
          { label: "Product ID", value: `#${inspectProduct.product_id}` },
          { label: "Brand", value: inspectProduct.product_brand || "Store Brand" },
          {
            label: "Category",
            value:
              categoryMap.get(inspectProduct.category_id)?.category_name || "—",
          },
          {
            label: "Price",
            value: inspectProduct.product_price
              ? `₱${Number(inspectProduct.product_price).toLocaleString("en-PH", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}`
              : "—",
          },
          {
            label: "Type / Gender",
            value: `${inspectProduct.product_type || "—"} · ${inspectProduct.product_gender || "—"
              } · ${inspectProduct.product_age_group || "—"}`,
          },
          { label: "Status", value: inspectProduct.product_status || "Active" },
          {
            label: "Supplier",
            value: linkedSupplier ? (
              <button
                type="button"
                onClick={() =>
                  setViewTarget({ kind: "supplier", item: linkedSupplier })
                }
                className="inline-flex items-center gap-1 font-semibold text-[#1F7A6F] hover:underline cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                {linkedSupplier.supplier_name}
              </button>
            ) : (
              <span className="text-[#7A6F64]">No supplier linked</span>
            ),
          },
          { label: "Created At", value: formatDateTime(getCreatedAt(inspectProduct)) },
          { label: "Updated At", value: formatDateTime(getUpdatedAt(inspectProduct)) },
        ];
        return (
          <div
            className="fixed inset-0 z-50 bg-[#0C0A07]/40 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setInspectProduct(null)}
          >
            <div
              className="bg-white/75 backdrop-blur-2xl backdrop-saturate-150 border border-white/70 rounded-3xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between pb-3 border-b border-[#EFE8DC]">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#1F7A6F]">
                    View Details
                  </p>
                  <h2 className="text-lg font-bold text-[#1F1A14]">
                    {inspectProduct.product_name}
                  </h2>
                </div>
                <button
                  onClick={() => setInspectProduct(null)}
                  className="p-1.5 rounded-full hover:bg-[#EFE7DB] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <dl className="mt-4 divide-y divide-[#EFE8DC]">
                {detailRows.map((row) => (
                  <div
                    key={row.label}
                    className="py-2 grid grid-cols-[120px_1fr] gap-3 text-sm"
                  >
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[#6B6056] pt-0.5">
                      {row.label}
                    </dt>
                    <dd className="text-[#1F1A14] break-words">{row.value}</dd>
                  </div>
                ))}
              </dl>

              <p className="mt-4 mb-1 text-xs font-bold uppercase tracking-wider text-[#6B6056]">
                Variants ({prodVariants.length})
              </p>
              <div className="max-h-56 overflow-y-auto divide-y divide-[#EFE8DC] border border-[#EFE8DC] rounded-2xl px-3">
                {prodVariants.length === 0 ? (
                  <p className="py-6 text-center text-sm text-[#6B6056]">
                    No size or color variants mapped yet.
                  </p>
                ) : (
                  prodVariants.map((v, idx) => {
                    const sz = sizeMap.get(v.size_id);
                    const c = colorMap.get(v.color_id);
                    return (
                      <div
                        key={getVariantId(v) ?? idx}
                        className="py-2.5 flex items-center justify-between text-sm"
                      >
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-black/20"
                            style={{ backgroundColor: resolveSwatchHex(c) }}
                          />
                          <span className="font-medium">
                            {c?.color_name || "Color"}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#E3F3F0] text-[#1F7A6F]">
                            {resolveSizeLabel(sz)}
                          </span>
                          <span className="text-xs text-[#1F7A6F] inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {getVariantLoc(v)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-bold text-[#1F7A6F]">
                            {getVariantQty(v)} pcs
                          </span>
                          <button
                            onClick={() => setViewTarget({ kind: "variant", item: v })}
                            title="View Variant Details"
                            className="p-1 text-[#5A5047] hover:text-[#1F1A14] cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              setInspectProduct(null);
                              openEditVariantModal(v);
                            }}
                            className="p-1 text-[#5A5047] hover:text-[#1F7A6F] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteVariant(v)}
                            className="p-1 text-[#5A5047] hover:text-[#C4532F] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-[#EFE8DC] flex flex-wrap justify-end gap-2">
                <button
                  onClick={() => openRestockForProduct(inspectProduct)}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-full text-xs font-medium bg-[#E3F3F0] text-[#1F7A6F] border border-[#BFE3DE] hover:bg-[#DDEFEC] cursor-pointer"
                >
                  <PackagePlus className="w-3.5 h-3.5" />
                  Quick Restock
                </button>
                <button
                  onClick={() => {
                    const prod = inspectProduct;
                    setInspectProduct(null);
                    openEditProductModal(prod);
                  }}
                  className="px-4 py-2 rounded-full text-xs font-medium bg-[#FFFFFF] border border-[#D9CFC0] text-[#3D342B] hover:border-[#2A9D8F] cursor-pointer"
                >
                  Edit Product
                </button>
                <button
                  onClick={() => {
                    const id = inspectProduct.product_id;
                    setInspectProduct(null);
                    openAddVariantModal(id);
                  }}
                  className="px-4 py-2 rounded-full text-xs font-medium bg-[#238478] text-white hover:bg-[#1C6B61] cursor-pointer"
                >
                  + Add Another Size / Color
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ================= MODAL: CREATE / EDIT PURCHASE ORDER (RESTOCK REQUEST) ================= */}
      {orderModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0C0A07]/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white/75 backdrop-blur-2xl backdrop-saturate-150 border border-white/70 rounded-3xl max-w-md w-full max-h-[92vh] overflow-y-auto p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#EFE8DC]">
              <h2 className="text-lg font-bold text-[#1F1A14]">
                {editingOrder ? "Edit Restock Request" : "New Restock Request"}
              </h2>
              <button
                onClick={() => setOrderModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-[#EFE7DB] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveOrder} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                  Product *
                </label>
                <SearchableCombobox
                  options={productOptions}
                  value={orderForm.product_id}
                  onChange={handleOrderProductChange}
                  placeholder="Search product..."
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                    Variant / Size / Color{" "}
                    <span className="font-normal text-[#7A6F64]">(Optional)</span>
                  </label>
                  <select
                    value={orderForm.variant_id}
                    disabled={!orderForm.product_id}
                    onChange={(e) =>
                      setOrderForm({ ...orderForm, variant_id: e.target.value })
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F] disabled:opacity-60"
                  >
                    <option value="">Any / not specified</option>
                    {(variantsByProduct.get(Number(orderForm.product_id)) || []).map(
                      (v, idx) => (
                        <option
                          key={getVariantId(v) ?? idx}
                          value={String(getVariantId(v) ?? "")}
                        >
                          {getVariantLabelById(
                            getVariantId(v),
                            v.size_id,
                            v.color_id
                          )}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                    Quantity (pcs) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={orderForm.quantity}
                    onChange={(e) =>
                      setOrderForm({ ...orderForm, quantity: e.target.value })
                    }
                    placeholder="e.g., 24"
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                  Supplier *
                </label>
                <SearchableCombobox
                  options={supplierOptions}
                  value={orderForm.supplier_id}
                  onChange={(val) =>
                    setOrderForm({ ...orderForm, supplier_id: val })
                  }
                  placeholder="Search supplier..."
                  required
                />
              </div>

              {employees.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                    Handled By (Employee)
                  </label>
                  <SearchableCombobox
                    options={employeeOptions}
                    value={orderForm.employee_id}
                    onChange={(val) =>
                      setOrderForm({ ...orderForm, employee_id: val })
                    }
                    placeholder="Search employee..."
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                    Order Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={orderForm.order_date}
                    onChange={(e) =>
                      setOrderForm({ ...orderForm, order_date: e.target.value })
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                    Status
                  </label>
                  <select
                    value={orderForm.status}
                    onChange={(e) =>
                      setOrderForm({ ...orderForm, status: e.target.value })
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                  >
                    {ORDER_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOrderModalOpen(false)}
                  className="px-4 py-2 rounded-full text-sm font-medium text-[#5A5047] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-full text-sm font-medium bg-[#FFE22E] text-[#0C0A07] cursor-pointer disabled:opacity-50"
                >
                  {submitting
                    ? "Saving..."
                    : editingOrder
                      ? "Update Request"
                      : "Create Request"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: CREATE / EDIT SUPPLIER ================= */}
      {supplierModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0C0A07]/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white/75 backdrop-blur-2xl backdrop-saturate-150 border border-white/70 rounded-3xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#EFE8DC]">
              <h2 className="text-lg font-bold text-[#1F1A14]">
                {editingSupplier ? "Edit Supplier" : "New Supplier"}
              </h2>
              <button
                onClick={() => setSupplierModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-[#EFE7DB] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSupplier} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                  Supplier Name *
                </label>
                <input
                  type="text"
                  required
                  value={supplierForm.supplier_name}
                  onChange={(e) =>
                    setSupplierForm({
                      ...supplierForm,
                      supplier_name: e.target.value,
                    })
                  }
                  placeholder="e.g., Denim House Distribution"
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                    Contact Number
                  </label>
                  <input
                    type="text"
                    value={supplierForm.supplier_contact_number}
                    onChange={(e) =>
                      setSupplierForm({
                        ...supplierForm,
                        supplier_contact_number: e.target.value,
                      })
                    }
                    placeholder="09215678901"
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                    Status
                  </label>
                  <select
                    value={supplierForm.supplier_status}
                    onChange={(e) =>
                      setSupplierForm({
                        ...supplierForm,
                        supplier_status: e.target.value,
                      })
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={supplierForm.supplier_email}
                  onChange={(e) =>
                    setSupplierForm({
                      ...supplierForm,
                      supplier_email: e.target.value,
                    })
                  }
                  placeholder="supplier@email.com"
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                  Address
                </label>
                <input
                  type="text"
                  value={supplierForm.supplier_address}
                  onChange={(e) =>
                    setSupplierForm({
                      ...supplierForm,
                      supplier_address: e.target.value,
                    })
                  }
                  placeholder="Pasig, Philippines"
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSupplierModalOpen(false)}
                  className="px-4 py-2 rounded-full text-sm font-medium text-[#5A5047] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-full text-sm font-medium bg-[#FFE22E] text-[#0C0A07] cursor-pointer"
                >
                  {submitting
                    ? "Saving..."
                    : editingSupplier
                      ? "Update Supplier"
                      : "Save Supplier"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: CREATE / EDIT EMPLOYEE ================= */}
      {employeeModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0C0A07]/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white/75 backdrop-blur-2xl backdrop-saturate-150 border border-white/70 rounded-3xl max-w-md w-full max-h-[92vh] overflow-y-auto p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#EFE8DC]">
              <h2 className="text-lg font-bold text-[#1F1A14]">
                {editingEmployee ? "Edit Employee" : "New Employee"}
              </h2>
              <button
                onClick={() => setEmployeeModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-[#EFE7DB] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEmployee} className="mt-4 space-y-3.5">
              {!editingEmployee ? (
                <div>
                  <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                    Link Registered User{" "}
                    <span className="font-normal text-[#7A6F64]">
                      (Optional · search username or user ID)
                    </span>
                  </label>
                  <SearchableCombobox
                    options={userOptions}
                    value={employeeForm.user_id}
                    onChange={(val) =>
                      setEmployeeForm({ ...employeeForm, user_id: val })
                    }
                    placeholder={
                      users.length === 0
                        ? "No registered users loaded"
                        : "Search username or ID..."
                    }
                  />
                </div>
              ) : (
                employeeForm.user_id && (
                  <p className="text-xs text-[#6B6056]">
                    Linked user:{" "}
                    <span className="font-semibold text-[#1F1A14]">
                      {users.find((u) => String(u.id) === employeeForm.user_id)
                        ?.username || `User #${employeeForm.user_id}`}
                    </span>
                  </p>
                )
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                    First Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={employeeForm.first_name}
                    onChange={(e) =>
                      setEmployeeForm({
                        ...employeeForm,
                        first_name: e.target.value,
                      })
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                    Last Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={employeeForm.last_name}
                    onChange={(e) =>
                      setEmployeeForm({
                        ...employeeForm,
                        last_name: e.target.value,
                      })
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                  />
                </div>
              </div>

              <div className={editingEmployee ? "grid grid-cols-2 gap-3" : ""}>
                <div>
                  <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                    Role / Position
                  </label>
                  <select
                    value={employeeForm.role}
                    onChange={(e) =>
                      setEmployeeForm({ ...employeeForm, role: e.target.value })
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                  >
                    {(ROLE_OPTIONS.includes(employeeForm.role)
                      ? ROLE_OPTIONS
                      : [employeeForm.role, ...ROLE_OPTIONS]
                    ).map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                {editingEmployee && (
                  <div>
                    <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                      Status
                    </label>
                    <select
                      value={employeeForm.status}
                      onChange={(e) =>
                        setEmployeeForm({
                          ...employeeForm,
                          status: e.target.value,
                        })
                      }
                      className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={employeeForm.email}
                    onChange={(e) =>
                      setEmployeeForm({
                        ...employeeForm,
                        email: e.target.value,
                      })
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5A5047] mb-1">
                    Contact Number
                  </label>
                  <input
                    type="text"
                    value={employeeForm.contact_number}
                    onChange={(e) =>
                      setEmployeeForm({
                        ...employeeForm,
                        contact_number: e.target.value,
                      })
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#D9CFC0] text-sm focus:outline-none focus:border-[#2A9D8F]"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEmployeeModalOpen(false)}
                  className="px-4 py-2 rounded-full text-sm font-medium text-[#5A5047] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-full text-sm font-medium bg-[#FFE22E] text-[#0C0A07] cursor-pointer disabled:opacity-50"
                >
                  {submitting
                    ? "Saving..."
                    : editingEmployee
                      ? "Update Employee"
                      : "Save Employee"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: READ-ONLY VIEW DETAILS (Category · Variant · Order · Supplier · Employee) ================= */}
      {renderViewDetails()}

      {/* ================= DELETE CONFIRMATION (sits above every other modal) ================= */}
      <ConfirmDialog
        state={confirmState}
        loading={confirming}
        onCancel={() => setConfirmState(null)}
        onConfirm={runConfirm}
      />
    </div>
  );
}