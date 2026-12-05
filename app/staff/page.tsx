"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { DM_Sans, Plus_Jakarta_Sans } from "next/font/google";
import {
  Search, MapPin, LogOut, ImageOff, X, ArrowUpDown, ArrowRight, Check,
  Package, Layers, LayoutGrid, AlertTriangle, Send, Clock, List,
} from "lucide-react";
import { getAccessToken, getUserRole, homeForRole, clearTokens } from "@/lib/auth";
import { CONFIG } from "@/lib/config";

const dmSans = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["700", "800"] });

const API_BASE =
  CONFIG.API_BASE_URL || process.env.NEXT_PUBLIC_API_URL || "https://adet-hap.onrender.com";

/* ⚠️ restock request routes: change these two lines if your controller uses other paths */
const RESTOCK_PATH = "/restock_request"; //        POST  { variant_id, quantity_requested, note }
const RESTOCK_MINE_PATH = "/restock_request/mine"; // GET   the logged-in staff member's own requests

const VIDEOS = ["/video1.mp4", "/video2.mp4", "/video3.mp4", "/video4.mp4"];
const SEEN_KEY = "clothrack_staff_seen_requests";
const LOW_STOCK_MAX = 10; // same rule as the manager dashboard and the store page

/* ---------- types ---------- */
interface Category { category_id: number; category_name: string; category_image?: string | null }
interface Product {
  product_id: number;
  category_id: number;
  product_name: string;
  product_brand?: string | null;
  product_type?: string | null;
  product_status?: string | null;
  product_image?: string | null;
}
interface SizeItem { size_id: number; size_name?: string }
interface ColorItem { color_id: number; color_name: string; hex_code?: string | null; color_hex?: string | null }
interface Variant {
  variant_id?: number;
  product_id: number;
  size_id: number;
  color_id: number;
  variant_stock_quantity?: number;
  stock_quantity?: number;
  variant_location?: string;
  variant_image?: string | null;
  variant_last_restock_date?: string | null;
}
interface RestockRequest {
  request_id: number;
  variant_id: number;
  quantity_requested: number;
  note?: string | null;
  status: string; // Pending | Approved | Declined | Ordered
  manager_note?: string | null;
  created_at?: string;
  updated_at?: string;
}

/* one variant joined with its product, color, size and shelf */
interface Row {
  id: number;
  v: Variant;
  p: Product;
  qty: number;
  state: Avail;
  loc: string;
  color?: ColorItem;
  size?: SizeItem;
  photo: string;
}

type Tab = "overview" | "categories" | "products" | "requests";
const TABS: { key: Tab; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "categories", label: "Categories" },
  { key: "products", label: "Products & Racks" },
  { key: "requests", label: "My Requests" },
];

/* ---------- helpers ---------- */
type Avail = "in" | "low" | "out";
const qtyOf = (v: Variant) => Number(v.variant_stock_quantity ?? v.stock_quantity ?? 0) || 0;
const availOf = (q: number): Avail => (q <= 0 ? "out" : q <= LOW_STOCK_MAX ? "low" : "in");
const AVAIL_LABEL: Record<Avail, string> = { in: "In stock", low: "Low stock", out: "Out of stock" };
const AVAIL_STYLE: Record<Avail, string> = {
  in: "bg-[#E3F3F0] text-[#1F7A6F]",
  low: "bg-[#FEF3C7] text-[#92400E]",
  out: "bg-[#FDE8E8] text-[#B42318]",
};
const REQ_STYLE: Record<string, string> = {
  Pending: "bg-[#FEF3C7] text-[#92400E]",
  Approved: "bg-[#E3F3F0] text-[#1F7A6F]",
  Declined: "bg-[#FDE8E8] text-[#B42318]",
  Ordered: "bg-[#E0ECFF] text-[#1D4ED8]",
};
const REQ_STATUSES = ["Pending", "Approved", "Declined", "Ordered"];

const COLOR_HEX: Record<string, string> = {
  black: "#1F1F1F", white: "#F5F5F5", navy: "#1F2A5C", blue: "#3B66C4", denim: "#4A6C94",
  khaki: "#BFA980", beige: "#D9C7A3", cream: "#F3E9D2", tan: "#C9A27A", brown: "#7A5230",
  pink: "#E58FB0", red: "#C0392B", maroon: "#7B1E2B", green: "#3E8E5A", olive: "#6B7036",
  sage: "#9CAF88", mint: "#A8DCC5", teal: "#2A9D8F", grey: "#9AA0A6", gray: "#9AA0A6",
  yellow: "#E9C46A", orange: "#E98A3C", purple: "#7E57A8", lavender: "#B9A6DB",
};

const norm = (s?: string | null) => (s ?? "").trim().toLowerCase();
const natural = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
const asList = <T,>(d: unknown): T[] =>
  Array.isArray(d) ? (d as T[]) : Array.isArray((d as { data?: unknown })?.data) ? ((d as { data: T[] }).data) : [];

const roleLabel = (role: string) => {
  const t = role
    .replace(/[_\-/]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
  return t && t.toLowerCase() !== "staff" ? `Staff (${t})` : "Staff";
};

/* each role opens on the page that fits its job (everyone can still go anywhere) */
type StockFilter = "all" | "in" | "low" | "out" | "need";
const landingFor = (role: string): { tab: Tab; view?: "table" | "grid" | "racks"; stock?: StockFilter } => {
  if (role.includes("rack")) return { tab: "products", view: "racks" };
  if (role.includes("inventory") || role.includes("stock")) return { tab: "products", stock: "need" };
  return { tab: "overview" };
};

const dateShort = (s?: string | null) => {
  if (!s) return "";
  const d = new Date(s);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" });
};

/* search: every typed word must appear somewhere (name, brand, color, size, shelf, id) */
const matches = (r: Row, q: string) => {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const hay = [
    r.p.product_name, r.p.product_brand, r.p.product_type,
    r.color?.color_name, r.size?.size_name, r.loc, String(r.p.product_id),
  ].join(" ").toLowerCase();
  return terms.every((t) => hay.includes(t));
};

type SortKey = "stock-asc" | "stock-desc" | "name" | "shelf";
const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: "stock-asc", label: "Stock, low to high" },
  { key: "stock-desc", label: "Stock, high to low" },
  { key: "name", label: "Name, A to Z" },
  { key: "shelf", label: "Shelf / rack" },
];

const STOCK_CHIPS: { key: StockFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "in", label: "In stock" },
  { key: "low", label: "Low stock" },
  { key: "out", label: "Out of stock" },
  { key: "need", label: "Needs restock" },
];

/* ---------- small UI pieces ---------- */
function Dropdown({
  button, children,
}: {
  button: React.ReactNode;
  children: (close: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full border border-[#D9CFBB] bg-white px-4 py-2 text-sm text-[#1F1A14] cursor-pointer hover:bg-[#FBF7EE]"
      >
        {button}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-30 mt-2 min-w-[210px] overflow-hidden rounded-xl border border-[#E8DFCF] bg-white py-1 shadow-lg">
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

function SortMenu<K extends string>({
  value, options, onChange,
}: { value: K; options: { key: K; label: string }[]; onChange: (k: K) => void }) {
  return (
    <Dropdown
      button={
        <>
          <ArrowUpDown className="h-4 w-4 text-[#264653]" />
          <span>Sort by</span>
        </>
      }
    >
      {(close) =>
        options.map((o) => {
          const on = o.key === value;
          return (
            <button
              key={o.key}
              type="button"
              role="menuitemradio"
              aria-checked={on}
              onClick={() => { onChange(o.key); close(); }}
              className={`flex w-full items-center justify-between gap-4 px-4 py-2.5 text-left text-sm cursor-pointer hover:bg-[#FBF7EE] ${on ? "font-semibold text-[#264653]" : "text-[#3D342B]"}`}
            >
              {o.label}
              {on && <Check className="h-4 w-4" />}
            </button>
          );
        })
      }
    </Dropdown>
  );
}

/* looping background clips (cycles forever, skips any clip that fails to load) */
function HeroVideos() {
  const [i, setI] = useState(0);
  const [still, setStill] = useState(false);
  const broken = useRef<Set<number>>(new Set());
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    setStill(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  const next = () => {
    for (let s = 1; s <= VIDEOS.length; s++) {
      const c = (i + s) % VIDEOS.length;
      if (broken.current.has(c)) continue;
      if (c === i) {
        const el = ref.current;
        if (el) { el.currentTime = 0; el.play().catch(() => {}); }
      } else setI(c);
      return;
    }
  };

  if (still) return null;
  return (
    // eslint-disable-next-line jsx-a11y/media-has-caption
    <video
      key={i}
      ref={ref}
      src={VIDEOS[i]}
      autoPlay
      muted
      playsInline
      preload="auto"
      onEnded={next}
      onError={() => { broken.current.add(i); next(); }}
      className="absolute inset-0 h-full w-full object-cover opacity-40"
    />
  );
}

function StatCard({
  icon, label, value, chip, onClick, tone = "teal",
}: {
  icon: React.ReactNode; label: string; value: React.ReactNode; chip: string; onClick: () => void;
  tone?: "teal" | "amber";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-3xl bg-[#EFE6D6]/95 p-4 text-left shadow-lg backdrop-blur transition-transform hover:-translate-y-0.5 cursor-pointer sm:p-5"
    >
      <div className="flex items-center justify-between text-[#5C5246]">
        <span className="text-[11px] font-semibold uppercase tracking-wider">{label}</span>
        <span className="text-[#1F7A6F]">{icon}</span>
      </div>
      <p className={`${jakarta.className} mt-2 text-3xl font-extrabold text-[#1F1A14]`}>{value}</p>
      <span className={`mt-3 inline-block rounded-full px-3 py-1 text-xs font-medium ${tone === "amber" ? "bg-[#FEF3C7] text-[#92400E]" : "bg-[#DDF1EE] text-[#1F7A6F]"}`}>
        {chip}
      </span>
    </button>
  );
}

function Thumb({ src, alt, className }: { src: string; alt: string; className: string }) {
  return (
    <div className={`relative shrink-0 overflow-hidden rounded-lg bg-[#F1EADB] ${className}`}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} draggable={false} className="absolute inset-0 h-full w-full object-cover object-top" />
      ) : (
        <div className="absolute inset-0 grid place-items-center text-[#B8AD97]">
          <ImageOff className="h-5 w-5" />
        </div>
      )}
    </div>
  );
}

/* the one place that decides: request button, or "already requested" chip */
function RequestAction({
  r, active, onRequest, onPhoto,
}: { r: Row; active?: RestockRequest; onRequest: (r: Row) => void; onPhoto?: boolean }) {
  if (active) {
    return (
      <span
        title={`You already asked for ${active.quantity_requested} pcs. It's ${active.status.toLowerCase()}.`}
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${onPhoto ? "shadow-md" : ""} ${REQ_STYLE[active.status] ?? "bg-[#EEE8DA] text-[#5C5246]"}`}
      >
        <Clock className="h-3.5 w-3.5" /> Requested · {active.status}
      </span>
    );
  }
  const urgent = r.state !== "in";
  return (
    <button
      type="button"
      onClick={() => onRequest(r)}
      className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold cursor-pointer transition-all duration-150 active:scale-95 ${
        urgent
          ? "bg-[#E76F51] text-white shadow-md shadow-[#E76F51]/30 hover:bg-[#D95F41] hover:-translate-y-0.5"
          : "bg-[#264653]/80 text-white shadow-md backdrop-blur-sm hover:bg-[#264653]"
      }`}
    >
      <Send className="h-3.5 w-3.5" /> Request restock
    </button>
  );
}

const ROW_COLS = "md:grid-cols-[48px_minmax(0,1.6fr)_120px_130px_190px]";

function VariantRow({
  r, hex, active, onRequest,
}: { r: Row; hex: string; active?: RestockRequest; onRequest: (r: Row) => void }) {
  return (
    <div className={`grid grid-cols-[48px_minmax(0,1fr)] ${ROW_COLS} items-center gap-x-4 gap-y-2 px-3 py-3 sm:px-4`}>
      <Thumb src={r.photo} alt={r.p.product_name} className="h-14 w-12" />

      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{r.p.product_name}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5C5246]">
          {r.p.product_brand && <span>{r.p.product_brand}</span>}
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded-full border border-black/10" style={{ backgroundColor: hex }} />
            {r.color?.color_name ?? "—"}
          </span>
          <span>· {r.size?.size_name ?? "—"}</span>
          <span className="text-[#8A7F70]">· #{r.p.product_id}</span>
        </p>
        {/* phones: stock + shelf under the name */}
        <p className="mt-1 flex flex-wrap items-center gap-2 text-xs md:hidden">
          <span className={`rounded-full px-2 py-0.5 font-semibold ${AVAIL_STYLE[r.state]}`}>
            {r.qty} pcs · {AVAIL_LABEL[r.state]}
          </span>
          {r.loc && (
            <span className="inline-flex items-center gap-1 text-[#3D342B]">
              <MapPin className="h-3.5 w-3.5 text-[#264653]" />{r.loc}
            </span>
          )}
        </p>
      </div>

      <div className="hidden md:block">
        <p className={`${jakarta.className} text-lg font-extrabold leading-none`}>{r.qty}</p>
        <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${AVAIL_STYLE[r.state]}`}>
          {AVAIL_LABEL[r.state]}
        </span>
      </div>

      <div className="hidden md:flex items-center gap-1 text-sm text-[#3D342B]">
        {r.loc ? (
          <>
            <MapPin className="h-4 w-4 shrink-0 text-[#264653]" />
            <span className="truncate">{r.loc}</span>
          </>
        ) : (
          <span className="text-[#8A7F70]">No shelf set</span>
        )}
      </div>

      <div className="col-start-2 md:col-start-auto md:justify-self-end">
        <RequestAction r={r} active={active} onRequest={onRequest} />
      </div>
    </div>
  );
}

function VariantCard({
  r, hex, active, onRequest,
}: { r: Row; hex: string; active?: RestockRequest; onRequest: (r: Row) => void }) {
  return (
    <div className="group overflow-hidden rounded-2xl border border-[#EADFCB] bg-white transition-shadow hover:shadow-lg">
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#F1EADB]">
        {r.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={r.photo} alt={r.p.product_name} draggable={false} className="absolute inset-0 h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105" />
        ) : (
          <div className="absolute inset-0 grid place-items-center text-[#B8AD97]"><ImageOff className="h-8 w-8" /></div>
        )}
        <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-bold shadow-sm ${AVAIL_STYLE[r.state]}`}>
          {r.qty} pcs · {AVAIL_LABEL[r.state]}
        </span>
        <div className="absolute inset-x-3 bottom-3 flex justify-center">
          <RequestAction r={r} active={active} onRequest={onRequest} onPhoto />
        </div>
      </div>
      <div className="p-3">
        <p className="truncate text-sm font-semibold">{r.p.product_name}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#5C5246]">
          {r.p.product_brand && <span>{r.p.product_brand}</span>}
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded-full border border-black/10" style={{ backgroundColor: hex }} />
            {r.color?.color_name ?? "—"}
          </span>
          <span>· {r.size?.size_name ?? "—"}</span>
        </p>
        <p className="mt-1.5 flex items-center gap-1 text-xs text-[#3D342B]">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#264653]" />
          <span className="truncate">{r.loc || "No shelf set"}</span>
        </p>
      </div>
    </div>
  );
}

function RestockModal({
  row, hex, onClose, onSubmit,
}: {
  row: Row; hex: string; onClose: () => void;
  onSubmit: (qty: number, note: string) => Promise<void>;
}) {
  const [qty, setQty] = useState("20");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const n = Math.floor(Number(qty));
  const valid = Number.isFinite(n) && n >= 1 && n <= 9999;

  const send = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setErr(null);
    try {
      await onSubmit(n, note);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "We couldn't send your request. Please try again.");
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[#0F181C]/55 px-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}
    >
      <div role="dialog" aria-modal="true" aria-label="Request restock" className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className={`${jakarta.className} text-xl font-extrabold text-[#264653]`}>Request restock</h2>
            <p className="text-sm text-[#5C5246]">Your manager will review it. You can follow it in My Requests.</p>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-full hover:bg-[#F1EADB] cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-[#FBF7EE] p-3">
          <Thumb src={row.photo} alt={row.p.product_name} className="h-16 w-14" />
          <div className="min-w-0 text-sm">
            <p className="truncate font-semibold">{row.p.product_name}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#5C5246]">
              <span className="h-3 w-3 rounded-full border border-black/10" style={{ backgroundColor: hex }} />
              {row.color?.color_name ?? "—"} · {row.size?.size_name ?? "—"}
              {row.loc && <> · <MapPin className="h-3 w-3" />{row.loc}</>}
            </p>
            <p className="mt-1 text-xs">
              On the racks now: <b>{row.qty} pcs</b>{" "}
              <span className={`rounded-full px-2 py-0.5 font-semibold ${AVAIL_STYLE[row.state]}`}>{AVAIL_LABEL[row.state]}</span>
            </p>
          </div>
        </div>

        <label className="mt-4 block text-sm font-medium">
          How many pieces do you need?
          <input
            type="number"
            min={1}
            max={9999}
            inputMode="numeric"
            autoFocus
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") send(); }}
            className="mt-1 w-full rounded-xl border border-[#D9CFBB] bg-white px-3 py-2 text-base outline-none focus:border-[#264653]"
          />
        </label>
        <div className="mt-2 flex gap-2">
          {[10, 20, 50].map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setQty(String(q))}
              className={`rounded-full border px-3 py-1 text-xs font-medium cursor-pointer ${n === q ? "border-[#264653] bg-[#264653] text-white" : "border-[#D9CFBB] text-[#3D342B] hover:bg-[#FBF7EE]"}`}
            >
              {q} pcs
            </button>
          ))}
        </div>

        <label className="mt-4 block text-sm font-medium">
          Note for your manager <span className="font-normal text-[#8A7F70]">(optional)</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={255}
            rows={3}
            placeholder="e.g. Customers keep asking for this size."
            className="mt-1 w-full resize-none rounded-xl border border-[#D9CFBB] bg-white px-3 py-2 text-sm outline-none focus:border-[#264653]"
          />
        </label>

        {err && <p role="alert" className="mt-3 rounded-xl bg-[#FDE8E8] px-3 py-2 text-sm text-[#B42318]">{err}</p>}

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="rounded-full border border-[#D9CFBB] px-5 py-2 text-sm font-medium cursor-pointer">
            Cancel
          </button>
          <button
            type="button"
            onClick={send}
            disabled={!valid || busy}
            className="inline-flex items-center gap-2 rounded-full bg-[#264653] px-5 py-2 text-sm font-semibold text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="h-4 w-4" /> {busy ? "Sending…" : "Send request"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* =============================== PAGE =============================== */
export default function StaffPage() {
  const router = useRouter();

  /* data */
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [sizes, setSizes] = useState<SizeItem[]>([]);
  const [colors, setColors] = useState<ColorItem[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [requests, setRequests] = useState<RestockRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reqError, setReqError] = useState<string | null>(null);

  /* photos / swatch colors saved in this browser by the manager dashboard (temporary) */
  const [customImages, setCustomImages] = useState<Record<string, string>>({});
  const [customHex, setCustomHex] = useState<Record<string, string>>({});

  /* who am I */
  const [roleKey, setRoleKey] = useState("");
  const [roleText, setRoleText] = useState("Staff");

  /* ui */
  const [tab, setTab] = useState<Tab>("overview");
  const [pView, setPView] = useState<"table" | "grid" | "racks">("table");
  const [search, setSearch] = useState("");
  const [catId, setCatId] = useState("");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const [sort, setSort] = useState<SortKey>("stock-asc");
  const [limit, setLimit] = useState(60);
  const [quick, setQuick] = useState("");
  const [reqFilter, setReqFilter] = useState("all");
  const [restockFor, setRestockFor] = useState<Row | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  /* "something changed on my request" tracking */
  const [seen, setSeen] = useState<Record<string, string>>({});
  const seenRef = useRef<Record<string, string>>({});
  const [fresh, setFresh] = useState<Set<number>>(new Set());

  /* ---------- api ---------- */
  const api = async (method: string, path: string, body?: unknown) => {
    const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAccessToken()}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (res.status === 401) {
      clearTokens();
      router.push("/login");
      throw new Error("Session expired");
    }
    if (!res.ok) {
      let msg = "Request failed";
      try {
        const j = await res.json();
        if (typeof j?.message === "string") msg = j.message;
        else if (Array.isArray(j?.message) && j.message.length) msg = String(j.message[0]);
      } catch {
        /* no message */
      }
      throw new Error(msg);
    }
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  };

  const loadRequests = async () => {
    try {
      const d = await api("GET", RESTOCK_MINE_PATH);
      setRequests(asList<RestockRequest>(d));
      setReqError(null);
    } catch (e) {
      setReqError(e instanceof Error ? e.message : "We couldn't load your requests.");
    }
  };

  /* ---------- guard: only staff roles belong here ---------- */
  useEffect(() => {
    const role = String(getUserRole() ?? "");
    if (!getAccessToken()) {
      router.push("/login");
      return;
    }
    if (homeForRole(role) !== "/staff") {
      router.push(homeForRole(role));
      return;
    }
    setRoleKey(norm(role));
    setRoleText(roleLabel(role));
  }, [router]);

  /* ---------- each role opens on its own page (once) ---------- */
  const landed = useRef(false);
  useEffect(() => {
    if (!roleKey || landed.current) return;
    landed.current = true;
    const l = landingFor(roleKey);
    setTab(l.tab);
    if (l.view) setPView(l.view);
    if (l.stock) setStockFilter(l.stock);
  }, [roleKey]);

  /* ---------- load data ---------- */
  useEffect(() => {
    try {
      const imgs = localStorage.getItem("clothrack_custom_images");
      if (imgs) setCustomImages(JSON.parse(imgs));
      const hex = localStorage.getItem("clothrack_color_hex_map");
      if (hex) setCustomHex(JSON.parse(hex));
      const s = localStorage.getItem(SEEN_KEY);
      if (s) {
        const parsed = JSON.parse(s);
        seenRef.current = parsed;
        setSeen(parsed);
      }
    } catch {
      /* ignore */
    }
    if (!getAccessToken()) return;

    (async () => {
      try {
        const [cat, prod, size, color, vari] = await Promise.all([
          api("GET", "/category"),
          api("GET", "/product"),
          api("GET", "/sizes"),
          api("GET", "/color"),
          api("GET", "/product_variant"),
        ]);
        setCategories(asList<Category>(cat));
        setProducts(asList<Product>(prod));
        setSizes(asList<SizeItem>(size));
        setColors(asList<ColorItem>(color));
        setVariants(asList<Variant>(vari));
      } catch {
        setError("We couldn't load the racks right now. Please refresh and try again.");
      } finally {
        setLoading(false);
      }
    })();
    loadRequests();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* keep requests fresh: every minute and whenever the tab gets focus again */
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) loadRequests(); }, 60000);
    const onFocus = () => loadRequests();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", onFocus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3400);
    return () => clearTimeout(t);
  }, [notice]);

  /* ---------- lookups ---------- */
  const colorMap = useMemo(() => new Map(colors.map((c) => [c.color_id, c])), [colors]);
  const sizeMap = useMemo(() => new Map(sizes.map((s) => [s.size_id, s])), [sizes]);
  const productMap = useMemo(() => new Map(products.map((p) => [p.product_id, p])), [products]);

  const hexFor = (c?: ColorItem): string => {
    if (!c) return "#C8BFA8";
    const explicit = c.hex_code || c.color_hex;
    if (explicit && /^#[0-9A-Fa-f]{3,8}$/.test(explicit.trim())) return explicit.trim();
    const name = (c.color_name || "").trim().toLowerCase();
    if (customHex[name]) return customHex[name];
    const hit = Object.keys(COLOR_HEX).find((k) => name.includes(k));
    return hit ? COLOR_HEX[hit] : "#C8BFA8";
  };

  const rows = useMemo<Row[]>(
    () =>
      variants.flatMap((v) => {
        if (v.variant_id === undefined) return [];
        const p = productMap.get(v.product_id);
        if (!p) return [];
        const qty = qtyOf(v);
        const photo =
          v.variant_image ||
          customImages[`variant-${p.product_id}-${v.color_id}`] ||
          p.product_image ||
          customImages[`product-${p.product_id}`] ||
          "";
        return [{
          id: v.variant_id, v, p, qty, state: availOf(qty),
          loc: (v.variant_location ?? "").trim(),
          color: colorMap.get(v.color_id), size: sizeMap.get(v.size_id), photo,
        }];
      }),
    [variants, productMap, colorMap, sizeMap, customImages]
  );

  const rowById = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);

  /* ---------- duplicate guard: a variant with a request still in progress ---------- */
  const activeByVariant = useMemo(() => {
    const m = new Map<number, RestockRequest>();
    const newestFirst = [...requests].sort(
      (a, b) => new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime()
    );
    for (const r of newestFirst) {
      if (m.has(r.variant_id)) continue;
      let live = false;
      if (r.status === "Pending" || r.status === "Approved") live = true;
      else if (r.status === "Ordered") {
        /* an order is "in progress" until the variant gets restocked on/after the request date */
        const last = rowById.get(r.variant_id)?.v.variant_last_restock_date;
        const made = r.created_at ? new Date(r.created_at).toLocaleDateString("en-CA") : "";
        live = !last || !made || last.slice(0, 10) < made;
      }
      if (live) m.set(r.variant_id, r);
    }
    return m;
  }, [requests, rowById]);

  /* ---------- "changed since you last looked" badge ---------- */
  const changed = useMemo(
    () => requests.filter((r) => r.status !== "Pending" && seen[String(r.request_id)] !== r.status),
    [requests, seen]
  );

  useEffect(() => {
    if (tab !== "requests") {
      setFresh((f) => (f.size ? new Set() : f));
      return;
    }
    const ch = requests.filter((r) => r.status !== "Pending" && seenRef.current[String(r.request_id)] !== r.status);
    if (ch.length) setFresh((f) => new Set([...f, ...ch.map((r) => r.request_id)]));
    const next = { ...seenRef.current };
    requests.forEach((r) => { next[String(r.request_id)] = r.status; });
    seenRef.current = next;
    setSeen(next);
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  }, [tab, requests]);

  /* ---------- numbers for the overview ---------- */
  const stats = useMemo(() => {
    const need = rows
      .filter((r) => r.state !== "in")
      .sort((a, b) => a.qty - b.qty || natural(a.p.product_name, b.p.product_name));
    return {
      units: rows.reduce((s, r) => s + r.qty, 0),
      racks: new Set(rows.map((r) => r.loc.toLowerCase()).filter(Boolean)).size,
      low: rows.filter((r) => r.state === "low").length,
      out: rows.filter((r) => r.state === "out").length,
      need,
    };
  }, [rows]);

  const quickMatches = useMemo(
    () => (quick.trim() ? rows.filter((r) => matches(r, quick)).slice(0, 6) : []),
    [rows, quick]
  );

  /* ---------- products & racks list ---------- */
  const baseRows = useMemo(
    () => rows.filter((r) => (!catId || String(r.p.category_id) === catId) && matches(r, search)),
    [rows, catId, search]
  );
  const chipCount = (k: StockFilter) =>
    k === "all" ? baseRows.length
      : k === "need" ? baseRows.filter((r) => r.state !== "in").length
        : baseRows.filter((r) => r.state === k).length;

  const listRows = useMemo(() => {
    const f = baseRows.filter((r) =>
      stockFilter === "all" ? true : stockFilter === "need" ? r.state !== "in" : r.state === stockFilter
    );
    const byName = (a: Row, b: Row) => natural(a.p.product_name, b.p.product_name);
    const byShelf = (a: Row, b: Row) => natural(a.loc || "~", b.loc || "~") || byName(a, b);
    const effective: SortKey = pView === "racks" ? "shelf" : sort;
    return f.sort(
      effective === "stock-asc" ? (a, b) => a.qty - b.qty || byName(a, b)
        : effective === "stock-desc" ? (a, b) => b.qty - a.qty || byName(a, b)
          : effective === "name" ? byName
            : byShelf
    );
  }, [baseRows, stockFilter, sort, pView]);

  useEffect(() => { setLimit(60); }, [search, catId, stockFilter, sort, pView]);

  const visibleRows = listRows.slice(0, limit);
  const rackGroups = useMemo(() => {
    const m = new Map<string, Row[]>();
    visibleRows.forEach((r) => {
      const k = r.loc || "No shelf set";
      m.set(k, [...(m.get(k) ?? []), r]);
    });
    return Array.from(m, ([name, items]) => ({ name, items }));
  }, [visibleRows]);
  const rackTotals = useMemo(() => {
    const m = new Map<string, { units: number; need: number; count: number }>();
    listRows.forEach((r) => {
      const k = r.loc || "No shelf set";
      const t = m.get(k) ?? { units: 0, need: 0, count: 0 };
      t.units += r.qty; t.count += 1; if (r.state !== "in") t.need += 1;
      m.set(k, t);
    });
    return m;
  }, [listRows]);

  /* ---------- navigation helpers ---------- */
  const goTo = (t: Tab) => {
    setTab(t);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const openProducts = (opts: { stock?: StockFilter; view?: "table" | "grid" | "racks"; cat?: string; q?: string } = {}) => {
    setStockFilter(opts.stock ?? "all");
    setPView(opts.view ?? "table");
    setCatId(opts.cat ?? "");
    setSearch(opts.q ?? "");
    goTo("products");
  };
  const logout = () => {
    clearTokens();
    router.push("/login");
  };

  /* ---------- send a restock request ---------- */
  const submitRestock = async (r: Row, qty: number, note: string) => {
    const created = await api("POST", RESTOCK_PATH, {
      variant_id: r.id,
      quantity_requested: qty,
      note: note.trim() || undefined,
    });
    const body = (created?.data ?? created) as Partial<RestockRequest> | null;
    const req: RestockRequest = {
      request_id: body?.request_id ?? -Date.now(),
      variant_id: r.id,
      quantity_requested: qty,
      note: note.trim() || null,
      status: body?.status ?? "Pending",
      manager_note: null,
      created_at: body?.created_at ?? new Date().toISOString(),
    };
    setRequests((prev) => [req, ...prev.filter((x) => x.request_id !== req.request_id)]);
    setRestockFor(null);
    setNotice(`Request sent: ${qty} pcs of ${r.p.product_name}.`);
    loadRequests();
  };

  /* ---------- derived for My Requests ---------- */
  const myRequests = useMemo(
    () =>
      [...requests]
        .sort((a, b) => new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime())
        .filter((r) => reqFilter === "all" || r.status === reqFilter),
    [requests, reqFilter]
  );
  const reqCount = (s: string) => requests.filter((r) => s === "all" || r.status === s).length;

  const pendingCount = reqCount("Pending");

  /* ---------- tiny render helpers ---------- */
  const rowEl = (r: Row) => (
    <VariantRow key={r.id} r={r} hex={hexFor(r.color)} active={activeByVariant.get(r.id)} onRequest={setRestockFor} />
  );
  const cardEl = (r: Row) => (
    <VariantCard key={r.id} r={r} hex={hexFor(r.color)} active={activeByVariant.get(r.id)} onRequest={setRestockFor} />
  );
  const colHead = (
    <div className={`hidden md:grid ${ROW_COLS} gap-x-4 px-4 pb-2 text-xs font-semibold uppercase tracking-wide text-[#8A7F70]`}>
      <span />
      <span>Item</span>
      <span>Stock</span>
      <span>Shelf</span>
      <span className="justify-self-end">Action</span>
    </div>
  );

  /* category tiles (shared by Overview and the Categories tab) */
  const categoryGrid = (
    <>
      {loading ? (
        <p className="py-10 text-center text-sm text-[#8A7F70]">Loading…</p>
      ) : categories.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#8A7F70]">No categories yet.</p>
      ) : (
        <div className="mt-8 flex flex-wrap justify-center gap-y-8">
          {categories.map((c) => {
            const inCat = rows.filter((r) => r.p.category_id === c.category_id);
            const prodCount = products.filter((p) => p.category_id === c.category_id).length;
            const needCount = inCat.filter((r) => r.state !== "in").length;
            const photo = c.category_image || customImages[`category-${c.category_id}`] || inCat.find((r) => r.photo)?.photo || "";
            return (
              <div key={c.category_id} className="group flex w-1/2 flex-col items-center px-2.5 sm:w-1/3 md:w-1/4 lg:w-1/6">
                <button
                  type="button"
                  onClick={() => openProducts({ cat: String(c.category_id) })}
                  className="block aspect-square w-full max-w-[104px] cursor-pointer overflow-hidden focus:outline-none"
                >
                  {photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photo} alt={c.category_name} className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[#F6F5F0]">
                      <Package className="h-7 w-7 text-[#7A6F64] group-hover:text-[#1F7A6F]" />
                    </div>
                  )}
                </button>
                <button type="button" onClick={() => openProducts({ cat: String(c.category_id) })} className="mt-2.5 line-clamp-2 max-w-[130px] cursor-pointer text-center text-xs font-medium group-hover:text-[#1F7A6F] focus:outline-none">
                  {c.category_name}
                </button>
                <span className="mt-1 text-[11px] text-[#8A7F70]">{prodCount} {prodCount === 1 ? "product" : "products"}</span>
                {needCount > 0 && (
                  <span className="mt-1 rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-semibold text-[#92400E]">{needCount} need restock</span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );

  /* ---------- page ---------- */
  return (
    <div className={`${dmSans.className} min-h-screen bg-[#FBF7EE] text-[#1F1A14]`}>
      {/* navbar */}
      <header className="sticky top-0 z-40 border-b border-[#EDE3CC] bg-[#FFFDF5]/85 backdrop-blur-xl">
        <div className="mx-auto flex min-h-16 max-w-[1440px] flex-wrap items-center justify-between gap-x-4 px-4 sm:px-8">
          <button type="button" onClick={() => goTo("overview")} title="CloThRACK" className="relative h-16 w-24 sm:w-32 cursor-pointer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.svg" alt="CloThRACK" className="pointer-events-none absolute left-0 top-1/2 h-11 w-auto max-w-none -translate-y-1/2 select-none object-contain sm:h-12" />
          </button>

          <nav aria-label="Staff pages" className="order-last flex w-full items-center gap-1 overflow-x-auto pb-2 lg:order-none lg:w-auto lg:pb-0">
            <div className="mx-auto flex items-center gap-1 rounded-full border border-[#E8DCC4] bg-[#F7F1E2] p-1">
              {TABS.map((t) => {
                const on = tab === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    aria-current={on ? "page" : undefined}
                    onClick={() => goTo(t.key)}
                    className={`relative shrink-0 rounded-full px-4 py-1.5 text-sm font-medium cursor-pointer transition-colors ${on ? "bg-[#264653] text-white" : "text-[#3D342B] hover:bg-[#264653]/10"}`}
                  >
                    {t.label}
                    {t.key === "requests" && changed.length > 0 && (
                      <span
                        title={`${changed.length} request update${changed.length === 1 ? "" : "s"}`}
                        className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-[#E76F51] px-1 text-[10px] font-bold text-white"
                      >
                        {changed.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </nav>

          <div className="flex items-center gap-2 py-3">
            <span className="hidden rounded-full border border-[#E8DCC4] bg-white px-3 py-1.5 text-xs font-semibold text-[#264653] sm:inline">
              {roleText}
            </span>
            <button type="button" onClick={logout} className="flex items-center gap-1.5 rounded-full border border-[#F0C9C0] bg-[#FDECE8] px-4 py-1.5 text-sm font-medium text-[#C2410C] cursor-pointer">
              <LogOut className="h-4 w-4" /> Logout
            </button>
          </div>
        </div>
      </header>

      {error && (
        <div className="mx-auto mt-4 max-w-[1440px] px-4 sm:px-8">
          <p role="alert" className="rounded-xl bg-[#FDE8E8] px-4 py-3 text-sm text-[#B42318]">{error}</p>
        </div>
      )}

      {/* ====================== OVERVIEW ====================== */}
      {tab === "overview" && (
        <>
          {/* hero: fills the screen under the navbar, same structure as the customer page */}
          <section className="relative isolate flex min-h-[calc(100svh-6.5rem)] w-full bg-[#0F181C] lg:min-h-[calc(100svh-4rem)]">
            <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
              <HeroVideos />
              <div className="absolute inset-0 bg-gradient-to-b from-[#0F181C]/70 via-[#0F181C]/20 to-[#0F181C]/85" />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(8,14,17,0.65)_100%)]" />
            </div>

            <div className="relative z-30 mx-auto flex w-full max-w-[1440px] flex-col justify-between gap-10 px-4 py-10 sm:px-8 sm:py-14">
              <div className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="inline-flex w-fit items-center rounded-full border border-[#FDE68A] bg-[#FEF3C7]/95 px-3.5 py-1 text-xs font-semibold text-[#92400E]">
                  {roleText} · Floor view
                </span>
            {/* find an item */}
            <div className="relative w-full sm:max-w-sm lg:max-w-md">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#264653]" />
              <input
                value={quick}
                onChange={(e) => setQuick(e.target.value)}
                placeholder="Find an item: name, color, size or shelf (e.g. “pink M”)"
                aria-label="Find an item"
                className="w-full rounded-full border border-white/40 bg-white py-3 pl-12 pr-12 text-sm sm:text-base text-[#1F1A14] shadow-lg outline-none focus:border-[#FFE22E]"
              />
              {quick && (
                <button type="button" onClick={() => setQuick("")} aria-label="Clear search" className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full hover:bg-[#F1EADB] cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              )}

              {quick.trim() && (
                <div className="absolute top-full left-0 right-0 z-40 mt-2 max-h-[50vh] overflow-auto rounded-2xl border border-[#E8DFCF] bg-white text-[#1F1A14] shadow-2xl">
                  {quickMatches.length === 0 ? (
                    <p className="px-5 py-6 text-center text-sm text-[#5C5246]">Nothing matches &ldquo;{quick}&rdquo;. Try fewer words.</p>
                  ) : (
                    <>
                      <div className="divide-y divide-[#F0E8D8]">{quickMatches.map(rowEl)}</div>
                      <button
                        type="button"
                        onClick={() => openProducts({ q: quick })}
                        className="flex w-full items-center justify-center gap-1.5 border-t border-[#F0E8D8] px-4 py-3 text-sm font-semibold text-[#264653] cursor-pointer hover:bg-[#FBF7EE]"
                      >
                        See all results in Products &amp; Racks <ArrowRight className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
                </div>
                <h1 className={`${jakarta.className} max-w-3xl text-4xl font-extrabold leading-[1.05] text-white sm:text-6xl`}>
                  <span className="text-[#FFE22E]">Welcome back</span> to the shop floor
                </h1>
              </div>

              <div className="space-y-5">
                {/* intro bottom-left, search bottom-right */}
                <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                  <p className="max-w-xl text-base text-white/85 sm:text-lg">
                    Find where an item is, check its exact stock, and ask your manager to restock what&rsquo;s running out.
                  </p>
                </div>

                {/* the four stat cards sit on the video */}
                <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                  <StatCard icon={<Package className="h-5 w-5" />} label="Total products" value={loading ? "…" : products.length}
                    chip={`${categories.length} ${categories.length === 1 ? "category" : "categories"}`} onClick={() => openProducts()} />
                  <StatCard icon={<Layers className="h-5 w-5" />} label="Units in stock" value={loading ? "…" : stats.units.toLocaleString("en-PH")}
                    chip={`${rows.length} variants`} onClick={() => openProducts()} />
                  <StatCard icon={<LayoutGrid className="h-5 w-5" />} label="Racks / shelves" value={loading ? "…" : stats.racks}
                    chip="Open rack view" onClick={() => openProducts({ view: "racks" })} />
                  <StatCard icon={<AlertTriangle className="h-5 w-5" />} tone="amber" label="Low-stock variants" value={loading ? "…" : stats.low}
                    chip={`${stats.out} out of stock`} onClick={() => openProducts({ stock: "need" })} />
                </div>
              </div>
            </div>
          </section>

          <div className="mx-auto max-w-[1440px] px-4 pb-14 pt-10 sm:px-8">
            {/* categories come first, right after the hero */}
            <section id="categories" className="scroll-mt-20 rounded-3xl border border-white/70 bg-white/75 p-6 shadow-xs backdrop-blur-2xl sm:p-10">
              <div className="border-b border-[#EFE8DC] pb-6">
                <h2 className="text-2xl font-bold">Categories</h2>
                <p className="mt-0.5 text-sm text-[#6B6056]">Select a category to see its items in Products &amp; Racks.</p>
              </div>
              {categoryGrid}
            </section>

            <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              {/* needs attention */}
              <section className="rounded-3xl border border-white/70 bg-white/80 p-5 shadow-xs sm:p-6">
                <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[#EFE8DC] pb-4">
                  <div>
                    <h2 className="text-xl font-bold">Needs restocking</h2>
                    <p className="text-sm text-[#6B6056]">Out of stock first, then the lowest counts.</p>
                  </div>
                  {stats.need.length > 6 && (
                    <button type="button" onClick={() => openProducts({ stock: "need" })} className="inline-flex items-center gap-1 text-sm font-semibold text-[#264653] cursor-pointer hover:underline">
                      See all {stats.need.length} <ArrowRight className="h-4 w-4" />
                    </button>
                  )}
                </div>
                {loading ? (
                  <p className="py-8 text-center text-sm text-[#8A7F70]">Loading…</p>
                ) : stats.need.length === 0 ? (
                  <p className="py-8 text-center text-sm text-[#1F7A6F]">Everything is stocked. Nothing needs restocking right now.</p>
                ) : (
                  <div className="-mx-3 divide-y divide-[#F0E8D8] sm:-mx-4">{stats.need.slice(0, 6).map(rowEl)}</div>
                )}
              </section>

              {/* my requests snapshot */}
              <section className="rounded-3xl border border-white/70 bg-white/80 p-5 shadow-xs sm:p-6">
                <div className="flex items-end justify-between gap-2 border-b border-[#EFE8DC] pb-4">
                  <div>
                    <h2 className="text-xl font-bold">My requests</h2>
                    <p className="text-sm text-[#6B6056]">{pendingCount} waiting for your manager</p>
                  </div>
                  <button type="button" onClick={() => goTo("requests")} className="inline-flex items-center gap-1 text-sm font-semibold text-[#264653] cursor-pointer hover:underline">
                    Open <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {REQ_STATUSES.map((s) => (
                    <span key={s} className={`rounded-full px-3 py-1 text-xs font-semibold ${REQ_STYLE[s]}`}>{s} · {reqCount(s)}</span>
                  ))}
                </div>
                {reqError ? (
                  <p className="mt-4 rounded-xl bg-[#FDE8E8] px-3 py-2 text-sm text-[#B42318]">{reqError}</p>
                ) : requests.length === 0 ? (
                  <p className="mt-6 text-center text-sm text-[#8A7F70]">No requests yet.</p>
                ) : (
                  <ul className="mt-4 space-y-2">
                    {[...requests]
                      .sort((a, b) => new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime())
                      .slice(0, 3)
                      .map((q) => {
                        const r = rowById.get(q.variant_id);
                        return (
                          <li key={q.request_id} className="flex items-center justify-between gap-3 rounded-xl bg-[#FBF7EE] px-3 py-2 text-sm">
                            <span className="min-w-0 truncate">
                              <b>{q.quantity_requested}×</b> {r?.p.product_name ?? `Variant #${q.variant_id}`}
                              {r && <span className="text-[#5C5246]"> · {r.color?.color_name} {r.size?.size_name}</span>}
                            </span>
                            <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${REQ_STYLE[q.status] ?? ""}`}>{q.status}</span>
                          </li>
                        );
                      })}
                  </ul>
                )}
              </section>
            </div>
          </div>
        </>
      )}

      {/* ====================== CATEGORIES ====================== */}
      {tab === "categories" && (
        <section className="mx-auto max-w-[1440px] px-4 pb-14 pt-8 sm:px-8">
          <div className="rounded-3xl border border-white/70 bg-white/75 p-6 shadow-xs backdrop-blur-2xl sm:p-10">
            <div className="border-b border-[#EFE8DC] pb-6">
              <h1 className="text-2xl font-bold">Categories</h1>
              <p className="mt-0.5 text-sm text-[#6B6056]">Select a category to see its items in Products &amp; Racks.</p>
            </div>
            {categoryGrid}
          </div>
        </section>
      )}

      {/* ====================== PRODUCTS & RACKS ====================== */}
      {tab === "products" && (
        <section className="mx-auto max-w-[1440px] px-4 pb-14 pt-8 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-3 pb-5">
            <div>
              <h1 className={`${jakarta.className} text-3xl font-extrabold text-[#264653]`}>Products &amp; Racks</h1>
              <p className="text-sm text-[#5C5246]">Exact stock and shelf for every variant. View only. Ask your manager when something runs low.</p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex rounded-full border border-[#D9CFBB] bg-white p-1">
                {([["table", "List", List], ["grid", "Grid", LayoutGrid], ["racks", "By rack", Layers]] as const).map(([k, label, Icon]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={pView === k}
                    onClick={() => setPView(k)}
                    className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium cursor-pointer ${pView === k ? "bg-[#264653] text-white" : "text-[#3D342B]"}`}
                  >
                    <Icon className="h-4 w-4" /> {label}
                  </button>
                ))}
              </div>
              {pView !== "racks" && <SortMenu value={sort} options={SORT_OPTIONS} onChange={setSort} />}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[240px] flex-1 sm:max-w-md">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A7F70]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Find an item: name, color, size or shelf"
                className="w-full rounded-full border border-[#D9CFBB] bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#264653]"
              />
            </div>
            <select
              value={catId}
              onChange={(e) => setCatId(e.target.value)}
              aria-label="Category"
              className="rounded-full border border-[#D9CFBB] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#264653] cursor-pointer"
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.category_id} value={c.category_id}>{c.category_name}</option>
              ))}
            </select>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {STOCK_CHIPS.map((c) => (
              <button
                key={c.key}
                type="button"
                aria-pressed={stockFilter === c.key}
                onClick={() => setStockFilter(c.key)}
                className={`rounded-full border px-4 py-1.5 text-sm font-medium cursor-pointer ${stockFilter === c.key ? "border-[#264653] bg-[#264653] text-white" : "border-[#D9CFBB] bg-white text-[#3D342B] hover:bg-[#FBF7EE]"}`}
              >
                {c.label} <span className="opacity-70">{chipCount(c.key)}</span>
              </button>
            ))}
          </div>

          <p className="mb-3 mt-5 text-sm text-[#1F1A14]">
            Results: {listRows.length} {listRows.length === 1 ? "variant" : "variants"}
          </p>

          {loading ? (
            <p className="py-16 text-center text-sm text-[#8A7F70]">Loading the racks…</p>
          ) : listRows.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D9CFBB] bg-white/60 px-6 py-14 text-center">
              <p className="font-semibold">Nothing matches</p>
              <p className="mt-1 text-sm text-[#5C5246]">Try a different word or clear the filters.</p>
              <button
                type="button"
                onClick={() => { setSearch(""); setCatId(""); setStockFilter("all"); }}
                className="mt-4 rounded-full bg-[#264653] px-5 py-2 text-sm font-medium text-white cursor-pointer"
              >
                Clear filters
              </button>
            </div>
          ) : pView === "table" ? (
            <>
              {colHead}
              <div className="divide-y divide-[#F0E8D8] overflow-hidden rounded-2xl border border-[#EADFCB] bg-white">
                {visibleRows.map(rowEl)}
              </div>
            </>
          ) : pView === "grid" ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {visibleRows.map(cardEl)}
            </div>
          ) : (
            <div className="space-y-5">
              {rackGroups.map((g) => {
                const t = rackTotals.get(g.name);
                return (
                  <div key={g.name} className="overflow-hidden rounded-2xl border border-[#EADFCB] bg-white">
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F4EFE3] px-4 py-3">
                      <h3 className="flex items-center gap-2 text-sm font-bold text-[#264653]">
                        <MapPin className="h-4 w-4" /> {g.name}
                      </h3>
                      <p className="text-xs text-[#5C5246]">
                        {t?.count ?? g.items.length} variants · {t?.units ?? 0} units
                        {t && t.need > 0 && <span className="ml-2 rounded-full bg-[#FEF3C7] px-2 py-0.5 font-semibold text-[#92400E]">{t.need} need restock</span>}
                      </p>
                    </div>
                    <div className="divide-y divide-[#F0E8D8]">{g.items.map(rowEl)}</div>
                  </div>
                );
              })}
            </div>
          )}

          {listRows.length > limit && (
            <div className="mt-5 text-center">
              <button type="button" onClick={() => setLimit((l) => l + 60)} className="rounded-full border border-[#D9CFBB] bg-white px-6 py-2 text-sm font-medium cursor-pointer hover:bg-[#FBF7EE]">
                Show more ({listRows.length - limit} left)
              </button>
            </div>
          )}
        </section>
      )}

      {/* ====================== MY REQUESTS ====================== */}
      {tab === "requests" && (
        <section className="mx-auto max-w-[900px] px-4 pb-14 pt-8 sm:px-8">
          <div className="pb-5">
            <h1 className={`${jakarta.className} text-3xl font-extrabold text-[#264653]`}>My Requests</h1>
            <p className="mt-1 text-sm text-[#5C5246]">Restock requests you sent to your manager, and what they decided.</p>
          </div>

          {reqError && <p role="alert" className="mb-4 rounded-xl bg-[#FDE8E8] px-4 py-3 text-sm text-[#B42318]">{reqError}</p>}

          <div className="mb-5 flex flex-wrap gap-2">
            {["all", ...REQ_STATUSES].map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={reqFilter === s}
                onClick={() => setReqFilter(s)}
                className={`rounded-full border px-4 py-1.5 text-sm font-medium cursor-pointer ${reqFilter === s ? "border-[#264653] bg-[#264653] text-white" : "border-[#D9CFBB] bg-white text-[#3D342B] hover:bg-[#FBF7EE]"}`}
              >
                {s === "all" ? "All" : s} <span className="opacity-70">{reqCount(s)}</span>
              </button>
            ))}
          </div>

          {myRequests.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D9CFBB] bg-white/60 px-6 py-14 text-center">
              <p className="font-semibold">{requests.length === 0 ? "No requests yet" : "No requests with this status"}</p>
              <p className="mt-1 text-sm text-[#5C5246]">Use &ldquo;Request restock&rdquo; on any item in Products &amp; Racks.</p>
              <button type="button" onClick={() => openProducts({ stock: "need" })} className="mt-4 rounded-full bg-[#264653] px-5 py-2 text-sm font-medium text-white cursor-pointer">
                See items that need restocking
              </button>
            </div>
          ) : (
            <ul className="space-y-3">
              {myRequests.map((q) => {
                const r = rowById.get(q.variant_id);
                const isNew = fresh.has(q.request_id);
                return (
                  <li key={q.request_id} className={`rounded-2xl border bg-white p-4 ${isNew ? "border-[#E76F51]" : "border-[#EADFCB]"}`}>
                    <div className="flex items-start gap-3 sm:gap-4">
                      <Thumb src={r?.photo ?? ""} alt={r?.p.product_name ?? "Item"} className="h-20 w-16" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{r?.p.product_name ?? `Variant #${q.variant_id}`}</p>
                            {r && (
                              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#5C5246]">
                                <span className="inline-flex items-center gap-1">
                                  <span className="h-3 w-3 rounded-full border border-black/10" style={{ backgroundColor: hexFor(r.color) }} />
                                  {r.color?.color_name}
                                </span>
                                <span>· {r.size?.size_name}</span>
                                {r.loc && <span className="inline-flex items-center gap-1">· <MapPin className="h-3 w-3" />{r.loc}</span>}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            {isNew && <span className="rounded-full bg-[#E76F51] px-2 py-0.5 text-[10px] font-bold text-white">UPDATED</span>}
                            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${REQ_STYLE[q.status] ?? "bg-[#EEE8DA] text-[#5C5246]"}`}>{q.status}</span>
                          </div>
                        </div>

                        <p className="mt-2 text-sm">
                          Requested <b>{q.quantity_requested} pcs</b>
                          <span className="text-[#8A7F70]"> · {dateShort(q.created_at)}</span>
                        </p>
                        {q.note && <p className="mt-1 text-sm text-[#5C5246]">Your note: {q.note}</p>}
                        {q.manager_note && (
                          <p className="mt-2 rounded-xl bg-[#FBF7EE] px-3 py-2 text-sm">
                            <span className="font-semibold text-[#264653]">Manager:</span> {q.manager_note}
                          </p>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {restockFor && (
        <RestockModal
          row={restockFor}
          hex={hexFor(restockFor.color)}
          onClose={() => setRestockFor(null)}
          onSubmit={(qty, note) => submitRestock(restockFor, qty, note)}
        />
      )}

      {notice && (
        <div role="status" className="fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-[#264653] px-5 py-2.5 text-sm text-white shadow-lg">
          {notice}
        </div>
      )}
    </div>
  );
}