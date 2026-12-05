"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { DM_Sans, Plus_Jakarta_Sans } from "next/font/google";
import {
  Search, MapPin, LogOut, SlidersHorizontal, ImageOff, X, ChevronDown, Heart, Trash2,
  ArrowUpDown, ArrowRight, ArrowLeft, Check, Pencil, Home, Package,
} from "lucide-react";
import { getAccessToken, getUserRole, homeForRole, clearTokens } from "@/lib/auth";
import { CONFIG } from "@/lib/config";

const dmSans = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["700", "800"] });

const API_BASE =
  CONFIG.API_BASE_URL || process.env.NEXT_PUBLIC_API_URL || "https://adet-hap.onrender.com";

/* same videos the manager dashboard uses (public folder) */
const STORE_VIDEOS = ["/video1.mp4", "/video2.mp4", "/video3.mp4", "/video4.mp4"];

/* ---------- types ---------- */
interface Category { category_id: number; category_name: string; category_image?: string | null }
interface Product {
  product_id: number;
  category_id: number;
  product_name: string;
  product_brand?: string | null;
  product_price?: number | string | null;
  product_type?: string | null;
  product_gender?: string | null;
  product_age_group?: string | null;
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
}

interface Favorite { favorite_id: number; product_id: number; variant_id: number }

/* ---------- navbar tabs ---------- */
type Audience = "all" | "men" | "women" | "teens" | "kids" | "babies";
const AUDIENCES: { key: Audience; label: string }[] = [
  { key: "all", label: "Everyone" },
  { key: "men", label: "Men" },
  { key: "women", label: "Women" },
  { key: "teens", label: "Teens" },
  { key: "kids", label: "Kids" },
  { key: "babies", label: "Babies" },
];

const norm = (s?: string | null) => (s ?? "").trim().toLowerCase();

const inAudience = (p: Product, a: Audience): boolean => {
  if (a === "all") return true;
  const g = norm(p.product_gender);
  const age = norm(p.product_age_group);
  const baby = age.startsWith("bab") || age.includes("infant") || age.includes("toddler") || g.startsWith("bab");
  const teen = age.startsWith("teen");
  const kid = !baby && (age === "kids" || age === "kid" || g === "kids" || g === "kid");
  const adult = !baby && !teen && !kid;
  switch (a) {
    case "men": return adult && (g === "men" || g === "unisex" || g === "");
    case "women": return adult && (g === "women" || g === "unisex" || g === "");
    case "teens": return teen;
    case "kids": return kid;
    case "babies": return baby;
    default: return true;
  }
};

/* ---------- sort ---------- */
type SortKey = "featured" | "name-asc" | "name-desc" | "price-asc" | "price-desc" | "newest" | "oldest";
const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: "featured", label: "Featured" },
  { key: "name-asc", label: "Name, A to Z" },
  { key: "name-desc", label: "Name, Z to A" },
  { key: "price-asc", label: "Price, low to high" },
  { key: "price-desc", label: "Price, high to low" },
  { key: "newest", label: "Newest first" },
  { key: "oldest", label: "Oldest first" },
];

/* saved-items sort */
type SavedSortKey = "recent" | "oldest" | "name-asc" | "name-desc" | "price-asc" | "price-desc";
const SAVED_SORT_OPTIONS: { key: SavedSortKey; label: string }[] = [
  { key: "recent", label: "Recently saved" },
  { key: "oldest", label: "Oldest saved" },
  { key: "name-asc", label: "Name, A to Z" },
  { key: "name-desc", label: "Name, Z to A" },
  { key: "price-asc", label: "Price, low to high" },
  { key: "price-desc", label: "Price, high to low" },
];

/* product card photo shape: lower the second number (or use "aspect-square") to make cards shorter */
const CARD_PHOTO = "aspect-[9/10]";

/* saved list columns (desktop): checkbox | photo | item | price | availability */
const SAVED_COLS = "sm:grid-cols-[24px_104px_minmax(0,1fr)_112px_124px]";

const priceOrNull = (p: Product): number | null => {
  const n = Number(p.product_price);
  return p.product_price === null || p.product_price === undefined || p.product_price === "" || Number.isNaN(n)
    ? null
    : n;
};

/* ---------- helpers ---------- */
type Avail = "in" | "low" | "out";
const qtyOf = (v: Variant) => Number(v.variant_stock_quantity ?? v.stock_quantity ?? 0) || 0;
const availOf = (q: number): Avail => (q <= 0 ? "out" : q <= 10 ? "low" : "in");
const AVAIL_LABEL: Record<Avail, string> = { in: "In stock", low: "Low stock", out: "Out of stock" };
const AVAIL_STYLE: Record<Avail, string> = {
  in: "bg-[#E3F3F0] text-[#1F7A6F]",
  low: "bg-[#FEF3C7] text-[#92400E]",
  out: "bg-[#FDE8E8] text-[#B42318]",
};

const peso = (v: unknown) => {
  const n = Number(v);
  if (v === null || v === undefined || v === "" || Number.isNaN(n)) return "Ask in store";
  return `₱${n.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const COLOR_HEX: Record<string, string> = {
  black: "#1F1F1F", white: "#F5F5F5", navy: "#1F2A5C", blue: "#3B66C4", denim: "#4A6C94",
  khaki: "#BFA980", beige: "#D9C7A3", cream: "#F3E9D2", tan: "#C9A27A", brown: "#7A5230",
  pink: "#E58FB0", red: "#C0392B", maroon: "#7B1E2B", green: "#3E8E5A", olive: "#6B7036",
  sage: "#9CAF88", mint: "#A8DCC5", teal: "#2A9D8F", grey: "#9AA0A6", gray: "#9AA0A6",
  yellow: "#E9C46A", orange: "#E98A3C", purple: "#7E57A8", lavender: "#B9A6DB",
};

const toggle = <T,>(set: Set<T>, val: T): Set<T> => {
  const next = new Set(set);
  if (next.has(val)) next.delete(val);
  else next.add(val);
  return next;
};

type Opt = { value: string; label: string; count?: number };

const countBy = (list: Product[], get: (p: Product) => string | null | undefined): Opt[] => {
  const m = new Map<string, number>();
  list.forEach((p) => {
    const k = (get(p) ?? "").trim();
    if (k) m.set(k, (m.get(k) ?? 0) + 1);
  });
  return Array.from(m, ([value, count]) => ({ value, label: value, count })).sort((a, b) =>
    a.label.localeCompare(b.label)
  );
};

/* ---------- small UI pieces ---------- */
function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-[#E8DFCF] py-4 first:pt-0">
      <h3 className={`${jakarta.className} text-sm font-bold text-[#264653] mb-2.5`}>{title}</h3>
      {children}
    </div>
  );
}

function CheckRow({
  label, checked, onChange, count,
}: { label: string; checked: boolean; onChange: () => void; count?: number }) {
  return (
    <label className="flex items-center gap-2.5 py-1 text-sm cursor-pointer text-[#3D342B]">
      <input type="checkbox" checked={checked} onChange={onChange} className="h-4 w-4 accent-[#264653]" />
      <span className="flex-1">{label}</span>
      {count !== undefined && <span className="text-xs text-[#8A7F70]">{count}</span>}
    </label>
  );
}

function Checklist({
  options, selected, onToggle, limit = 6,
}: { options: Opt[]; selected: Set<string>; onToggle: (v: string) => void; limit?: number }) {
  const [all, setAll] = useState(false);
  const list = all ? options : options.slice(0, limit);
  if (options.length === 0) return <p className="text-sm text-[#8A7F70]">Nothing to filter yet.</p>;
  return (
    <>
      {list.map((o) => (
        <CheckRow key={o.value} label={o.label} count={o.count} checked={selected.has(o.value)} onChange={() => onToggle(o.value)} />
      ))}
      {options.length > limit && (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-1 text-xs font-medium text-[#264653] underline cursor-pointer">
          {all ? "Show less" : `Show ${options.length - limit} more`}
        </button>
      )}
    </>
  );
}

/* generic click-outside dropdown */
function Dropdown({
  button, children, align = "right", buttonClass,
}: {
  button: (open: boolean) => React.ReactNode;
  children: (close: () => void) => React.ReactNode;
  align?: "left" | "right";
  buttonClass?: string;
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
        className={buttonClass ?? "flex items-center gap-2 rounded-full border border-[#D9CFBB] bg-white px-4 py-2 text-sm text-[#1F1A14] cursor-pointer hover:bg-[#FBF7EE]"}
      >
        {button(open)}
      </button>
      {open && (
        <div
          role="menu"
          className={`absolute z-30 mt-2 min-w-[210px] overflow-hidden rounded-xl border border-[#E8DFCF] bg-white py-1 shadow-lg ${align === "right" ? "right-0" : "left-0"}`}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

/* sort button: up/down arrows icon + "Sort by", with a check on the active option */
function SortMenu<K extends string>({
  value, options, onChange,
}: { value: K; options: { key: K; label: string }[]; onChange: (k: K) => void }) {
  return (
    <Dropdown
      button={() => (
        <>
          <ArrowUpDown className="h-4 w-4 text-[#264653]" />
          <span>Sort by</span>
        </>
      )}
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

/* swipe a row to the left to reveal Delete (touch or mouse drag) */
function SwipeRow({
  children, onDelete, disabled,
}: { children: React.ReactNode; onDelete: () => void; disabled?: boolean }) {
  const W = 92;
  const [x, setX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const xRef = useRef(0);
  const start = useRef<{ x: number; y: number; base: number } | null>(null);
  const swiped = useRef(false);

  const move = (v: number) => { xRef.current = v; setX(v); };

  useEffect(() => { if (disabled) move(0); }, [disabled]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#EADFCB] bg-[#C2410C]">
      <button
        type="button"
        onClick={onDelete}
        tabIndex={x < 0 ? 0 : -1}
        aria-label="Delete saved item"
        className="absolute inset-y-0 right-0 flex flex-col items-center justify-center gap-1 text-xs font-semibold text-white cursor-pointer"
        style={{ width: W }}
      >
        <Trash2 className="h-5 w-5" />
        Delete
      </button>
      <div
        className="relative bg-white"
        style={{
          transform: `translateX(${x}px)`,
          transition: dragging ? "none" : "transform 0.2s ease",
          touchAction: "pan-y",
        }}
        onPointerDown={(e) => {
          if (disabled) return;
          swiped.current = false;
          start.current = { x: e.clientX, y: e.clientY, base: xRef.current };
        }}
        onPointerMove={(e) => {
          const s = start.current;
          if (!s) return;
          const dx = e.clientX - s.x;
          const dy = e.clientY - s.y;
          if (!swiped.current) {
            if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
              swiped.current = true;
              setDragging(true);
              try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
            } else return;
          }
          move(Math.max(-W, Math.min(0, s.base + dx)));
        }}
        onPointerUp={(e) => {
          if (!start.current) return;
          start.current = null;
          if (swiped.current) {
            setDragging(false);
            move(xRef.current < -W / 2 ? -W : 0);
            try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
          }
        }}
        onPointerCancel={() => {
          start.current = null;
          setDragging(false);
          move(xRef.current < -W / 2 ? -W : 0);
        }}
        onClickCapture={(e) => {
          if (swiped.current) {
            e.stopPropagation();
            e.preventDefault();
            swiped.current = false;
          } else if (xRef.current < 0) {
            /* tapping an opened row just closes it */
            e.stopPropagation();
            e.preventDefault();
            move(0);
          }
        }}
      >
        {children}
      </div>
    </div>
  );
}

export default function StorePage() {
  const router = useRouter();

  /* data */
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [sizes, setSizes] = useState<SizeItem[]>([]);
  const [colors, setColors] = useState<ColorItem[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /* photos / swatch colors saved in this browser by the manager dashboard (temporary) */
  const [customImages, setCustomImages] = useState<Record<string, string>>({});
  const [customHex, setCustomHex] = useState<Record<string, string>>({});

  /* navbar tab + sort + filters */
  const [audience, setAudience] = useState<Audience>("all");
  const [sort, setSort] = useState<SortKey>("featured");
  const [search, setSearch] = useState("");
  const [catIds, setCatIds] = useState<Set<string>>(new Set());
  const [brands, setBrands] = useState<Set<string>>(new Set());
  const [types, setTypes] = useState<Set<string>>(new Set());
  const [shelves, setShelves] = useState<Set<string>>(new Set());
  const [colorIds, setColorIds] = useState<Set<number>>(new Set());
  const [sizeIds, setSizeIds] = useState<Set<number>>(new Set());
  const [avail, setAvail] = useState<Set<Avail>>(new Set());
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [pickedColor, setPickedColor] = useState<Record<number, number>>({});
  const [pickedSize, setPickedSize] = useState<Record<number, number>>({});

  /* saved items (hearts) */
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [view, setView] = useState<"browse" | "saved">("browse");
  const [notice, setNotice] = useState<string | null>(null);
  const [savedSort, setSavedSort] = useState<SavedSortKey>("recent");
  const [editMode, setEditMode] = useState(false);
  const [selectedFavs, setSelectedFavs] = useState<Set<number>>(new Set());

  /* hero video */
  const [activeVideo, setActiveVideo] = useState(0);
  const [brokenVideos, setBrokenVideos] = useState<Record<number, boolean>>({});
  const [reduceMotion, setReduceMotion] = useState(false);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const switching = useRef(false);

  useEffect(() => {
    setReduceMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  const brokenRef = useRef<Record<number, boolean>>({});
  brokenRef.current = brokenVideos;

  /* play the active clip from the start. Also re-runs when the hero comes back
     (browse view remounts the <video> tags), which used to leave it frozen. */
  useEffect(() => {
    if (reduceMotion || view !== "browse") return;
    switching.current = false;
    const cur = videoRefs.current[activeVideo];
    if (cur) {
      cur.currentTime = 0;
      cur.play().catch(() => {});
    }
    const t = setTimeout(() => {
      videoRefs.current.forEach((el, i) => {
        if (el && i !== activeVideo) el.pause();
      });
    }, 1050);
    return () => clearTimeout(t);
  }, [activeVideo, reduceMotion, view]);

  /* safety net: if the browser ever pauses/ends the active clip, kick it again so the loop never stops */
  useEffect(() => {
    if (reduceMotion || view !== "browse") return;
    const t = setInterval(() => {
      const el = videoRefs.current[activeVideo];
      if (!el || document.hidden) return;
      if (el.ended) nextVideo();
      else if (el.paused) el.play().catch(() => {});
    }, 1500);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeVideo, reduceMotion, view]);

  /* go to the next clip that actually loaded; wraps around forever. If only one clip works, replay it. */
  const nextVideo = () => {
    if (switching.current) return;
    let n = activeVideo;
    for (let s = 1; s <= STORE_VIDEOS.length; s++) {
      const c = (activeVideo + s) % STORE_VIDEOS.length;
      if (!brokenRef.current[c]) { n = c; break; }
    }
    if (n === activeVideo) {
      const el = videoRefs.current[activeVideo];
      if (el) { el.currentTime = 0; el.play().catch(() => {}); }
      return;
    }
    switching.current = true;
    setActiveVideo(n);
  };

  /* ---- guard: only customers (role "user") belong here ---- */
  useEffect(() => {
    const role = getUserRole();
    if (!getAccessToken()) router.push("/login");
    else if (homeForRole(role) !== "/store") router.push(homeForRole(role));
  }, [router]);

  /* ---- load data ---- */
  useEffect(() => {
    try {
      const imgs = localStorage.getItem("clothrack_custom_images");
      if (imgs) setCustomImages(JSON.parse(imgs));
      const hex = localStorage.getItem("clothrack_color_hex_map");
      if (hex) setCustomHex(JSON.parse(hex));
    } catch {
      /* ignore */
    }

    const token = getAccessToken();
    if (!token) return;

    const get = async <T,>(path: string): Promise<T[]> => {
      const res = await fetch(`${API_BASE}${path}`, { headers: { Authorization: `Bearer ${token}` } });
      if (res.status === 401) {
        clearTokens();
        router.push("/login");
        return [];
      }
      if (!res.ok) throw new Error(`Could not load ${path}`);
      const data = await res.json();
      if (Array.isArray(data)) return data;
      return Array.isArray(data?.data) ? data.data : [];
    };

    (async () => {
      try {
        const [cat, prod, size, color, vari, favs] = await Promise.all([
          get<Category>("/category"),
          get<Product>("/product"),
          get<SizeItem>("/sizes"),
          get<ColorItem>("/color"),
          get<Variant>("/product_variant"),
          get<Favorite>("/favorite").catch(() => [] as Favorite[]),
        ]);
        setCategories(cat);
        setProducts(prod);
        setSizes(size);
        setColors(color);
        setVariants(vari);
        setFavorites(favs);
      } catch {
        setError("We couldn't load the racks right now. Please refresh and try again.");
      } finally {
        setLoading(false);
      }
    })();
  }, [router]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3200);
    return () => clearTimeout(t);
  }, [notice]);

  const favByVariant = useMemo(() => new Map(favorites.map((f) => [f.variant_id, f])), [favorites]);

  /* ---- lookups ---- */
  const colorMap = useMemo(() => new Map(colors.map((c) => [c.color_id, c])), [colors]);
  const sizeMap = useMemo(() => new Map(sizes.map((s) => [s.size_id, s])), [sizes]);
  const catMap = useMemo(() => new Map(categories.map((c) => [c.category_id, c])), [categories]);

  const variantsByProduct = useMemo(() => {
    const m = new Map<number, Variant[]>();
    variants.forEach((v) => m.set(v.product_id, [...(m.get(v.product_id) ?? []), v]));
    return m;
  }, [variants]);

  /* best available photo for a product (any color) */
  const productPhoto = (p: Product): string => {
    const pv = variantsByProduct.get(p.product_id) ?? [];
    return (
      pv.find((v) => v.variant_image)?.variant_image ||
      p.product_image ||
      customImages[`product-${p.product_id}`] ||
      pv.map((v) => customImages[`variant-${p.product_id}-${v.color_id}`]).find(Boolean) ||
      ""
    );
  };

  const hexFor = (c?: ColorItem): string => {
    if (!c) return "#C8BFA8";
    const explicit = c.hex_code || c.color_hex;
    if (explicit && /^#[0-9A-Fa-f]{3,8}$/.test(explicit.trim())) return explicit.trim();
    const name = (c.color_name || "").trim().toLowerCase();
    if (customHex[name]) return customHex[name];
    const hit = Object.keys(COLOR_HEX).find((k) => name.includes(k));
    return hit ? COLOR_HEX[hit] : "#C8BFA8";
  };

  const shown = useMemo(
    () =>
      products.filter((p) => {
        const s = (p.product_status || "").toLowerCase();
        return !s.includes("inactive") && !s.includes("discontinued");
      }),
    [products]
  );
  const inTab = useMemo(() => shown.filter((p) => inAudience(p, audience)), [shown, audience]);

  /* category cards under the hero */
  const categoryCards = useMemo(
    () =>
      categories.map((c) => {
        const list = shown.filter((p) => p.category_id === c.category_id);
        const photoOwner = list.find((p) => productPhoto(p));
        const photo = c.category_image || customImages[`category-${c.category_id}`] || (photoOwner ? productPhoto(photoOwner) : "");
        return { c, count: list.length, photo };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [categories, shown, variantsByProduct, customImages]
  );

  /* ---- filter options ---- */
  const catOptions: Opt[] = useMemo(() => {
    const counts = new Map<number, number>();
    inTab.forEach((p) => counts.set(p.category_id, (counts.get(p.category_id) ?? 0) + 1));
    return categories.map((c) => ({
      value: String(c.category_id),
      label: c.category_name,
      count: counts.get(c.category_id) ?? 0,
    }));
  }, [categories, inTab]);
  const brandOptions = useMemo(() => countBy(inTab, (p) => p.product_brand), [inTab]);
  const typeOptions = useMemo(() => countBy(inTab, (p) => p.product_type), [inTab]);
  const shelfOptions: Opt[] = useMemo(() => {
    const set = new Set(variants.map((v) => (v.variant_location ?? "").trim()).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).map((v) => ({ value: v, label: v }));
  }, [variants]);
  const colorOptions = useMemo(() => {
    const ids = new Set(variants.map((v) => v.color_id));
    return colors.filter((c) => ids.has(c.color_id));
  }, [colors, variants]);
  const sizeOptions = useMemo(() => {
    const ids = new Set(variants.map((v) => v.size_id));
    return sizes.filter((s) => ids.has(s.size_id));
  }, [sizes, variants]);

  /* ---- apply filters, then sort ---- */
  const variantMatches = (v: Variant) =>
    (colorIds.size === 0 || colorIds.has(v.color_id)) &&
    (sizeIds.size === 0 || sizeIds.has(v.size_id)) &&
    (shelves.size === 0 || shelves.has((v.variant_location ?? "").trim())) &&
    (avail.size === 0 || avail.has(availOf(qtyOf(v))));

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const min = minPrice === "" ? null : Number(minPrice);
    const max = maxPrice === "" ? null : Number(maxPrice);
    const variantFilter = colorIds.size > 0 || sizeIds.size > 0 || shelves.size > 0 || avail.size > 0;

    const list = inTab.filter((p) => {
      if (q) {
        const hay = `${p.product_name} ${p.product_brand ?? ""} ${p.product_type ?? ""} ${catMap.get(p.category_id)?.category_name ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (catIds.size && !catIds.has(String(p.category_id))) return false;
      if (brands.size && !brands.has((p.product_brand ?? "").trim())) return false;
      if (types.size && !types.has((p.product_type ?? "").trim())) return false;
      const price = Number(p.product_price);
      if (min !== null && !(price >= min)) return false;
      if (max !== null && !(price <= max)) return false;
      if (variantFilter && !(variantsByProduct.get(p.product_id) ?? []).some(variantMatches)) return false;
      return true;
    });

    const byPrice = (dir: 1 | -1) => (a: Product, b: Product) => {
      const x = priceOrNull(a);
      const y = priceOrNull(b);
      if (x === null && y === null) return 0;
      if (x === null) return 1;
      if (y === null) return -1;
      return (x - y) * dir;
    };
    switch (sort) {
      case "name-asc": return [...list].sort((a, b) => a.product_name.localeCompare(b.product_name));
      case "name-desc": return [...list].sort((a, b) => b.product_name.localeCompare(a.product_name));
      case "price-asc": return [...list].sort(byPrice(1));
      case "price-desc": return [...list].sort(byPrice(-1));
      case "newest": return [...list].sort((a, b) => b.product_id - a.product_id);
      case "oldest": return [...list].sort((a, b) => a.product_id - b.product_id);
      default: return list;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inTab, search, catIds, brands, types, shelves, colorIds, sizeIds, avail, minPrice, maxPrice, variantsByProduct, catMap, sort]);

  const activeFilterCount =
    catIds.size + brands.size + types.size + shelves.size + colorIds.size + sizeIds.size + avail.size +
    (minPrice ? 1 : 0) + (maxPrice ? 1 : 0);

  const resetFilters = () => {
    setSearch(""); setCatIds(new Set()); setBrands(new Set()); setTypes(new Set()); setShelves(new Set());
    setColorIds(new Set()); setSizeIds(new Set()); setAvail(new Set()); setMinPrice(""); setMaxPrice("");
  };

  const scrollToProducts = () =>
    document.getElementById("products")?.scrollIntoView({ behavior: "smooth", block: "start" });

  const pickAudience = (a: Audience) => {
    setAudience(a);
    setView("browse");
    setTimeout(scrollToProducts, 60);
  };

  /* home icon: show every audience again and go back to the top */
  const goHome = () => {
    setAudience("all");
    setView("browse");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const jumpToCategory = (id: number) => {
    setCatIds(new Set([String(id)]));
    setAudience("all");
    scrollToProducts();
  };

  const logout = () => {
    clearTokens();
    router.push("/login");
  };

  const activeLabel = AUDIENCES.find((a) => a.key === audience)?.label ?? "Everyone";
  const listHeading = audience === "all" ? "Everything on the racks" : activeLabel;

  /* ---- one product card ---- */
  const renderCard = (p: Product) => {
    const pv = variantsByProduct.get(p.product_id) ?? [];
    const colorList = Array.from(new Set(pv.map((v) => v.color_id)));
    const firstMatch = pv.find(variantMatches) ?? pv[0];
    const picked = pickedColor[p.product_id];
    const activeColorId = picked !== undefined && colorList.includes(picked) ? picked : firstMatch?.color_id;
    const forColor = pv.filter((v) => v.color_id === activeColorId);
    const selected =
      forColor.find((v) => v.size_id === pickedSize[p.product_id]) ??
      forColor.find((v) => qtyOf(v) > 0) ??
      forColor[0];
    const status = availOf(selected ? qtyOf(selected) : 0);
    const shelf = selected?.variant_location || "Ask a staff member";
    const saved = selected?.variant_id !== undefined && favByVariant.has(selected.variant_id);
    const image =
      forColor.find((v) => v.variant_image)?.variant_image ||
      customImages[`variant-${p.product_id}-${activeColorId}`] ||
      p.product_image ||
      customImages[`product-${p.product_id}`] ||
      "";

    return (
      <article key={p.product_id} className="bg-white rounded-2xl border border-[#EADFCB] overflow-hidden flex flex-col">
        {/* photo fills the whole top of the card, no padding or bands */}
        <div className={`relative ${CARD_PHOTO} bg-[#F1EADB]`}>
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image} alt={p.product_name} className="absolute inset-0 h-full w-full object-cover object-top" />
          ) : (
            <div className="absolute inset-0 grid place-items-center text-[#B8AD97]">
              <ImageOff className="h-8 w-8" />
            </div>
          )}
          <span className="absolute left-2.5 top-2.5 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-medium text-[#3D342B]">
            {catMap.get(p.category_id)?.category_name ?? "Item"}
          </span>
          <button
            type="button"
            aria-pressed={saved}
            aria-label={saved ? "Remove this color and size from saved items" : "Save this color and size"}
            title={saved ? "Remove this color and size from saved items" : "Save this color and size"}
            onClick={() => toggleHeart(p, selected?.variant_id ?? null)}
            className="absolute right-2.5 top-2.5 grid h-9 w-9 place-items-center rounded-full bg-white/90 shadow-sm cursor-pointer hover:bg-white"
          >
            <Heart className={`h-[18px] w-[18px] ${saved ? "fill-[#E76F51] text-[#E76F51]" : "text-[#264653]"}`} />
          </button>
        </div>

        <div className="p-3.5 flex flex-col gap-2 flex-1">
          <div>
            <h3 className="font-semibold text-[15px] leading-snug">{p.product_name}</h3>
            <p className="text-xs text-[#8A7F70]">{[p.product_brand, p.product_gender].filter(Boolean).join(", ")}</p>
          </div>
          <p className={`${jakarta.className} text-[15px] font-extrabold text-[#264653]`}>{peso(p.product_price)}</p>

          {colorList.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {colorList.map((cid) => {
                const c = colorMap.get(cid);
                const on = cid === activeColorId;
                return (
                  <button
                    key={cid}
                    type="button"
                    title={c?.color_name}
                    aria-label={c?.color_name}
                    onClick={() => setPickedColor((m) => ({ ...m, [p.product_id]: cid }))}
                    className={`h-5 w-5 rounded-full border border-black/10 cursor-pointer ${on ? "ring-2 ring-offset-2 ring-[#264653]" : ""}`}
                    style={{ backgroundColor: hexFor(c) }}
                  />
                );
              })}
              <span className="text-xs text-[#8A7F70] ml-1">{colorMap.get(activeColorId as number)?.color_name}</span>
            </div>
          )}

          {forColor.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {forColor.map((v) => {
                const on = v.variant_id === selected?.variant_id;
                const isSaved = v.variant_id !== undefined && favByVariant.has(v.variant_id);
                return (
                  <button
                    key={`${v.size_id}-${v.color_id}-${v.variant_id ?? ""}`}
                    type="button"
                    aria-pressed={on}
                    title={`${qtyOf(v)} available${isSaved ? ", saved" : ""}`}
                    onClick={() => setPickedSize((m) => ({ ...m, [p.product_id]: v.size_id }))}
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs cursor-pointer ${on ? "bg-[#264653] border-[#264653] text-white" : qtyOf(v) > 0 ? "border-[#264653]/30 text-[#264653]" : "border-[#E5DCCB] text-[#B8AD97] line-through"}`}
                  >
                    {sizeMap.get(v.size_id)?.size_name ?? `Size ${v.size_id}`}
                    {isSaved && <Heart className="ml-1 h-2.5 w-2.5 fill-[#E76F51] text-[#E76F51]" />}
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-auto pt-2 flex items-center justify-between gap-2">
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${AVAIL_STYLE[status]}`}>
              {pv.length === 0 ? "Not on the racks" : AVAIL_LABEL[status]}
            </span>
            {pv.length > 0 && (
              <span className="flex items-center gap-1 text-xs text-[#3D342B]">
                <MapPin className="h-3.5 w-3.5 text-[#264653]" />
                {shelf}
              </span>
            )}
          </div>
        </div>
      </article>
    );
  };

  /* ---- saved items: talk to the backend ---- */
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
      } catch {
        /* no message */
      }
      throw new Error(msg);
    }
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  };

  const refreshFavorites = async () => {
    try {
      const data = await api("GET", "/favorite");
      setFavorites(Array.isArray(data) ? data : []);
    } catch {
      /* keep what we have */
    }
  };

  const toggleHeart = async (p: Product, variantId: number | null) => {
    if (variantId === null) {
      setNotice("This item isn't on the racks yet, so it can't be saved.");
      return;
    }
    const existing = favByVariant.get(variantId);
    try {
      if (existing) {
        setFavorites((fs) => fs.filter((f) => f.favorite_id !== existing.favorite_id));
        await api("DELETE", `/favorite/${existing.favorite_id}`);
      } else {
        const saved = await api("POST", "/favorite", { product_id: p.product_id, variant_id: variantId });
        if (saved) setFavorites((fs) => [saved, ...fs.filter((f) => f.variant_id !== variantId)]);
      }
    } catch {
      setNotice("We couldn't update your saved items. Please try again.");
      refreshFavorites();
    }
  };

  const changeFavVariant = async (f: Favorite, variantId: number) => {
    setFavorites((fs) => fs.map((x) => (x.favorite_id === f.favorite_id ? { ...x, variant_id: variantId } : x)));
    try {
      await api("PUT", `/favorite/${f.favorite_id}`, { variant_id: variantId });
    } catch (e) {
      setNotice(
        e instanceof Error && e.message !== "Request failed"
          ? e.message
          : "We couldn't change that. Please try again."
      );
      refreshFavorites();
    }
  };

  const removeFav = async (f: Favorite) => {
    setFavorites((fs) => fs.filter((x) => x.favorite_id !== f.favorite_id));
    try {
      await api("DELETE", `/favorite/${f.favorite_id}`);
    } catch {
      setNotice("We couldn't remove that. Please try again.");
      refreshFavorites();
    }
  };

  const imageFor = (p: Product, colorId: number | undefined, list: Variant[]) =>
    list.find((v) => v.variant_image)?.variant_image ||
    customImages[`variant-${p.product_id}-${colorId}`] ||
    p.product_image ||
    customImages[`product-${p.product_id}`] ||
    "";

  const exitEdit = () => {
    setEditMode(false);
    setSelectedFavs(new Set());
  };

  useEffect(() => {
    if (view !== "saved") exitEdit();
  }, [view]);

  const removeMany = async (ids: number[]) => {
    if (ids.length === 0) return;
    const gone = new Set(ids);
    setFavorites((fs) => fs.filter((f) => !gone.has(f.favorite_id)));
    setSelectedFavs(new Set());
    try {
      await Promise.all(ids.map((id) => api("DELETE", `/favorite/${id}`)));
    } catch {
      setNotice("We couldn't remove some items. Please try again.");
      refreshFavorites();
    }
  };

  const savedItems = useMemo(
    () =>
      favorites
        .map((f) => ({ f, p: shown.find((x) => x.product_id === f.product_id) }))
        .filter((x): x is { f: Favorite; p: Product } => Boolean(x.p)),
    [favorites, shown]
  );

  const sortedSaved = useMemo(() => {
    const list = [...savedItems];
    const byPrice = (dir: 1 | -1) => (a: { p: Product }, b: { p: Product }) => {
      const x = priceOrNull(a.p);
      const y = priceOrNull(b.p);
      if (x === null && y === null) return 0;
      if (x === null) return 1;
      if (y === null) return -1;
      return (x - y) * dir;
    };
    switch (savedSort) {
      case "oldest": return list.sort((a, b) => a.f.favorite_id - b.f.favorite_id);
      case "name-asc": return list.sort((a, b) => a.p.product_name.localeCompare(b.p.product_name));
      case "name-desc": return list.sort((a, b) => b.p.product_name.localeCompare(a.p.product_name));
      case "price-asc": return list.sort(byPrice(1));
      case "price-desc": return list.sort(byPrice(-1));
      default: return list.sort((a, b) => b.f.favorite_id - a.f.favorite_id);
    }
  }, [savedItems, savedSort]);

  const allSelected = sortedSaved.length > 0 && sortedSaved.every(({ f }) => selectedFavs.has(f.favorite_id));
  const toggleAll = () =>
    setSelectedFavs(allSelected ? new Set() : new Set(sortedSaved.map(({ f }) => f.favorite_id)));

  /* checked items + their total price */
  const selectedItems = useMemo(
    () => sortedSaved.filter(({ f }) => selectedFavs.has(f.favorite_id)),
    [sortedSaved, selectedFavs]
  );
  const selectedTotal = useMemo(
    () => selectedItems.reduce((sum, { p }) => sum + (priceOrNull(p) ?? 0), 0),
    [selectedItems]
  );
  const unpricedCount = selectedItems.filter(({ p }) => priceOrNull(p) === null).length;

  /* one saved item as a list row */
  const renderSaved = (f: Favorite, p: Product) => {
    const pv = variantsByProduct.get(p.product_id) ?? [];
    const current = pv.find((v) => v.variant_id === f.variant_id) ?? pv[0];
    const colorList = Array.from(new Set(pv.map((v) => v.color_id)));
    const forColor = pv.filter((v) => v.color_id === current?.color_id);
    const status = availOf(current ? qtyOf(current) : 0);
    const image = imageFor(p, current?.color_id, forColor);
    const checked = selectedFavs.has(f.favorite_id);
    const pickColor = (cid: number) => {
      const opts = pv.filter((v) => v.color_id === cid);
      const next = opts.find((v) => qtyOf(v) > 0) ?? opts[0];
      if (next?.variant_id !== undefined) changeFavVariant(f, next.variant_id);
    };

    return (
      <SwipeRow key={f.favorite_id} disabled={editMode} onDelete={() => removeFav(f)}>
        <div className={`grid grid-cols-[24px_88px_minmax(0,1fr)] ${SAVED_COLS} items-start gap-x-4 gap-y-3 p-3 sm:p-4`}>
          {/* checkbox: pick this item to include it in the total */}
          <input
            type="checkbox"
            aria-label={`Select ${p.product_name}`}
            checked={checked}
            onChange={() => setSelectedFavs((s) => toggle(s, f.favorite_id))}
            className="h-5 w-5 self-center cursor-pointer accent-[#264653]"
          />

          {/* photo */}
          <div className="relative h-28 w-[88px] sm:h-32 sm:w-full sm:max-w-[104px] overflow-hidden rounded-lg bg-[#F1EADB]">
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={image} alt={p.product_name} draggable={false} className="absolute inset-0 h-full w-full object-cover object-top" />
            ) : (
              <div className="absolute inset-0 grid place-items-center text-[#B8AD97]">
                <ImageOff className="h-6 w-6" />
              </div>
            )}
          </div>

          {/* item: name, id, color, size */}
          <div className="min-w-0 space-y-1.5">
            <h3 className="text-[15px] font-semibold leading-snug">{p.product_name}</h3>
            <p className="text-xs text-[#5C5246]">
              <span className="font-semibold text-[#1F1A14]">Product ID:</span> {p.product_id}
            </p>

            <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#5C5246]">
              <span className="font-semibold text-[#1F1A14]">Color:</span>
              {colorList.map((cid) => {
                const c = colorMap.get(cid);
                const on = cid === current?.color_id;
                return (
                  <button
                    key={cid}
                    type="button"
                    title={c?.color_name}
                    aria-label={c?.color_name}
                    aria-pressed={on}
                    onClick={() => pickColor(cid)}
                    className={`h-5 w-5 rounded-full border border-black/10 cursor-pointer ${on ? "ring-2 ring-offset-2 ring-[#264653]" : ""}`}
                    style={{ backgroundColor: hexFor(c) }}
                  />
                );
              })}
              <span className="ml-1">{colorMap.get(current?.color_id as number)?.color_name}</span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#5C5246]">
              <span className="font-semibold text-[#1F1A14]">Size:</span>
              {forColor.map((v) => {
                const on = v.variant_id === current?.variant_id;
                return (
                  <button
                    key={`${v.size_id}-${v.variant_id ?? ""}`}
                    type="button"
                    aria-pressed={on}
                    onClick={() => v.variant_id !== undefined && changeFavVariant(f, v.variant_id)}
                    className={`rounded-full border px-2.5 py-0.5 text-xs cursor-pointer ${on ? "bg-[#264653] border-[#264653] text-white" : qtyOf(v) > 0 ? "border-[#264653]/30 text-[#264653]" : "border-[#E5DCCB] text-[#B8AD97] line-through"}`}
                  >
                    {sizeMap.get(v.size_id)?.size_name ?? `Size ${v.size_id}`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* price */}
          <div className="col-start-3 sm:col-start-auto">
            <p className={`${jakarta.className} text-base font-extrabold text-[#1F1A14]`}>{peso(p.product_price)}</p>
            <p className="text-xs text-[#8A7F70]">{[p.product_brand, p.product_gender].filter(Boolean).join(", ")}</p>
          </div>

          {/* availability + shelf */}
          <div className="col-start-3 sm:col-start-auto flex flex-wrap items-center gap-x-3 gap-y-1.5 sm:flex-col sm:items-start">
            <span className={`w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold ${AVAIL_STYLE[status]}`}>
              {pv.length === 0 ? "Not on the racks" : AVAIL_LABEL[status]}
            </span>
            {current?.variant_location && (
              <span className="flex items-center gap-1 text-xs text-[#3D342B]">
                <MapPin className="h-3.5 w-3.5 text-[#264653]" />
                {current.variant_location}
              </span>
            )}
          </div>
        </div>
      </SwipeRow>
    );
  };

  /* ---- page ---- */
  return (
    <div className={`${dmSans.className} flex min-h-screen flex-col bg-[#FBF7EE] text-[#1F1A14]`}>
      {/* navbar */}
      <header className="sticky top-0 z-40 bg-[#FFFDF5]/85 backdrop-blur-xl border-b border-[#EDE3CC]">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 flex flex-wrap items-center justify-between gap-x-4 min-h-16">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            title="CloThRACK"
            className="relative h-16 w-24 sm:w-32 cursor-pointer"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.svg"
              alt="CloThRACK"
              className="absolute left-0 top-1/2 -translate-y-1/2 h-11 sm:h-12 w-auto max-w-none object-contain pointer-events-none select-none"
            />
          </button>

          <nav aria-label="Shop by" className="order-last lg:order-none w-full lg:w-auto flex items-center gap-1 overflow-x-auto pb-2 lg:pb-0">
            {AUDIENCES.map((a) => {
              const on = audience === a.key;
              const isHome = a.key === "all";
              return (
                <React.Fragment key={a.key}>
                <button
                  type="button"
                  aria-current={on ? "page" : undefined}
                  aria-label={isHome ? "Home" : undefined}
                  title={isHome ? "Home" : undefined}
                  onClick={() => {
                    if (isHome) goHome();
                    else pickAudience(a.key);
                  }}
                  className={`shrink-0 rounded-full ${isHome ? "grid h-9 w-9 place-items-center" : "px-4 py-1.5"} text-sm font-medium cursor-pointer transition-colors ${on ? "bg-[#264653] text-white" : "text-[#3D342B] hover:bg-[#264653]/10"}`}
                >
                  {isHome ? <Home className="h-[18px] w-[18px]" /> : a.label}
                </button>
                {isHome && <span aria-hidden className="mx-2 h-5 w-px shrink-0 bg-[#D9CFBB]" />}
                </React.Fragment>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 py-3">
            <button
              type="button"
              onClick={() => {
                setView("saved");
                window.scrollTo({ top: 0 });
              }}
              title="Saved items"
              aria-label={`Saved items (${favorites.length})`}
              className={`relative grid h-9 w-9 place-items-center rounded-full border cursor-pointer ${view === "saved" ? "border-[#264653] bg-[#264653] text-white" : "border-[#E8DCC4] text-[#264653] hover:bg-[#264653]/10"}`}
            >
              <Heart className="h-[18px] w-[18px]" />
              {favorites.length > 0 && (
                <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-[#E76F51] px-1 text-[10px] font-bold text-white">
                  {favorites.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={logout}
              className="flex items-center gap-1.5 rounded-full border border-[#F0C9C0] bg-[#FDECE8] px-4 py-1.5 text-sm font-medium text-[#C2410C] cursor-pointer"
            >
              <LogOut className="h-4 w-4" /> Logout
            </button>
          </div>
        </div>
      </header>

      {/* page content grows so the footer always sits at the bottom */}
      <div className="flex-1">
      {view === "browse" && (
      <>
      {/* hero: fills the screen under the navbar */}
      <section className="relative isolate w-full min-h-[calc(100svh-6.5rem)] lg:min-h-[calc(100svh-4rem)] bg-[#0F181C] flex">
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
          {!reduceMotion &&
            STORE_VIDEOS.map((src, idx) => {
              const isActive = idx === activeVideo;
              if (brokenVideos[idx]) return null;
              return (
                <div
                  key={src}
                  className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${isActive ? "opacity-100 z-10" : "opacity-0 z-0"}`}
                >
                  <video
                    ref={(el) => {
                      videoRefs.current[idx] = el;
                    }}
                    src={src}
                    muted
                    playsInline
                    preload="auto"
                    onTimeUpdate={(e) => {
                      if (!isActive) return;
                      const el = e.currentTarget;
                      if (el.duration && el.duration > 1.5 && el.duration - el.currentTime <= 1) nextVideo();
                    }}
                    onEnded={() => {
                      if (isActive) nextVideo();
                    }}
                    onError={() => {
                      brokenRef.current = { ...brokenRef.current, [idx]: true };
                      setBrokenVideos((prev) => ({ ...prev, [idx]: true }));
                      if (isActive) nextVideo();
                    }}
                    className="h-full w-full object-cover opacity-45 contrast-[1.08] saturate-[1.05]"
                  />
                </div>
              );
            })}
          {/* edge scrims + vignette */}
          <div className="absolute inset-0 z-20 bg-gradient-to-b from-[#0A1418]/70 via-[#0A1418]/20 to-[#0A1418]/85" />
          <div className="absolute inset-0 z-20 bg-[radial-gradient(ellipse_at_center,transparent_22%,rgba(10,20,24,0.86)_100%)]" />
        </div>

        {/* headline + intro sit top-left, the button sits bottom-right */}
        <div className="relative z-30 mx-auto w-full max-w-[1440px] px-4 sm:px-8 py-10 sm:py-14 flex flex-col justify-between gap-10">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FDE68A] bg-[#FEF3C7]/95 px-3.5 py-1 text-xs font-semibold text-[#92400E] shadow-xs">
              CloThRACK Store &amp; Rack Finder
            </span>
            <h1 className={`${jakarta.className} max-w-3xl text-4xl sm:text-6xl font-extrabold leading-[1.05] text-white`}>
              <span className="text-[#FFE22E]">See what&rsquo;s</span> on our racks before you come in
            </h1>
          </div>

          <div className="flex flex-col-reverse gap-5 sm:flex-row sm:items-end sm:justify-between">
            <p className="max-w-xl text-base sm:text-lg text-white/85">
              Browse by who it&rsquo;s for, check what&rsquo;s in stock, and note the shelf. Everything here is in our store.
            </p>
            <button
              type="button"
              onClick={scrollToProducts}
              className="inline-flex shrink-0 items-center gap-2 self-start sm:self-auto rounded-full bg-[#FFE22E] px-6 py-2.5 text-sm font-semibold text-[#1F1A14] cursor-pointer"
            >
              Browse the racks <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* categories: same tiles as the manager dashboard, right after the hero */}
      <section id="categories" className="mx-auto max-w-[1440px] px-4 sm:px-8 pt-10 scroll-mt-20">
        <div className="rounded-3xl border border-white/70 bg-white/75 p-6 sm:p-10 shadow-xs backdrop-blur-2xl">
          <div className="border-b border-[#EFE8DC] pb-6">
            <h2 className="text-2xl font-bold text-[#1F1A14]">Categories</h2>
            <p className="mt-0.5 text-sm text-[#6B6056]">Select a category to browse its items in the racks.</p>
          </div>

          {categoryCards.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#8A7F70]">{loading ? "Loading…" : "No categories yet."}</p>
          ) : (
            <div className="mt-8 flex flex-wrap justify-center gap-y-8">
              {categoryCards.map(({ c, photo }) => (
                <div key={c.category_id} className="group flex w-1/2 flex-col items-center px-2.5 sm:w-1/3 md:w-1/4 lg:w-1/6">
                  <button
                    type="button"
                    onClick={() => jumpToCategory(c.category_id)}
                    className="block aspect-square w-full max-w-[104px] cursor-pointer overflow-hidden focus:outline-none"
                  >
                    {photo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={photo} alt={c.category_name} className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-[#F6F5F0]">
                        <Package className="h-7 w-7 text-[#7A6F64] transition-colors group-hover:text-[#1F7A6F]" />
                      </div>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => jumpToCategory(c.category_id)}
                    className="mt-2.5 line-clamp-2 max-w-[130px] cursor-pointer text-center text-xs font-medium text-[#1F1A14] transition-colors focus:outline-none group-hover:text-[#1F7A6F]"
                  >
                    {c.category_name}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
        <div className="flex flex-col lg:flex-row gap-8 items-start py-10 pb-16">
          {/* filters: scrolls on its own */}
          <aside
            className={`${showFilters ? "block" : "hidden"} lg:block w-full lg:w-64 shrink-0 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:pr-3`}
          >
            <div className="flex items-center justify-between pb-3">
              <h2 className={`${jakarta.className} text-lg font-bold`}>Filters</h2>
              {activeFilterCount > 0 && (
                <button type="button" onClick={resetFilters} className="text-xs font-medium text-[#C2410C] cursor-pointer">
                  Clear all ({activeFilterCount})
                </button>
              )}
            </div>

            <FilterGroup title="Category">
              <Checklist options={catOptions} selected={catIds} onToggle={(v) => setCatIds((s) => toggle(s, v))} />
            </FilterGroup>

            <FilterGroup title="Color">
              <div className="flex flex-wrap gap-2">
                {colorOptions.map((c) => {
                  const on = colorIds.has(c.color_id);
                  return (
                    <button
                      key={c.color_id}
                      type="button"
                      title={c.color_name}
                      aria-label={c.color_name}
                      aria-pressed={on}
                      onClick={() => setColorIds((s) => toggle(s, c.color_id))}
                      className={`h-7 w-7 rounded-full border border-black/10 cursor-pointer ${on ? "ring-2 ring-offset-2 ring-[#264653]" : ""}`}
                      style={{ backgroundColor: hexFor(c) }}
                    />
                  );
                })}
              </div>
            </FilterGroup>

            <FilterGroup title="Size">
              <div className="flex flex-wrap gap-2">
                {sizeOptions.map((s) => {
                  const on = sizeIds.has(s.size_id);
                  return (
                    <button
                      key={s.size_id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setSizeIds((st) => toggle(st, s.size_id))}
                      className={`rounded-full border px-3 py-1 text-sm cursor-pointer ${on ? "bg-[#264653] border-[#264653] text-white" : "border-[#D9CFBB] text-[#3D342B] bg-white"}`}
                    >
                      {s.size_name ?? `Size ${s.size_id}`}
                    </button>
                  );
                })}
              </div>
            </FilterGroup>

            <FilterGroup title="Brand">
              <Checklist options={brandOptions} selected={brands} onToggle={(v) => setBrands((s) => toggle(s, v))} />
            </FilterGroup>

            <FilterGroup title="Type">
              <Checklist options={typeOptions} selected={types} onToggle={(v) => setTypes((s) => toggle(s, v))} />
            </FilterGroup>

            <FilterGroup title="Rack / shelf">
              <Checklist options={shelfOptions} selected={shelves} onToggle={(v) => setShelves((s) => toggle(s, v))} />
            </FilterGroup>

            <FilterGroup title="Availability">
              {(["in", "low", "out"] as Avail[]).map((a) => (
                <CheckRow key={a} label={AVAIL_LABEL[a]} checked={avail.has(a)} onChange={() => setAvail((s) => toggle(s, a))} />
              ))}
            </FilterGroup>

            <FilterGroup title="Price (₱)">
              <div className="flex items-center gap-2">
                <input
                  type="number" min={0} inputMode="numeric" placeholder="Min" value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  className="w-full rounded-full border border-[#D9CFBB] bg-white px-3 py-1.5 text-sm"
                />
                <span className="text-[#8A7F70]">to</span>
                <input
                  type="number" min={0} inputMode="numeric" placeholder="Max" value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  className="w-full rounded-full border border-[#D9CFBB] bg-white px-3 py-1.5 text-sm"
                />
              </div>
            </FilterGroup>
          </aside>

          {/* products */}
          <main id="products" className="flex-1 min-w-0 w-full scroll-mt-32 lg:scroll-mt-24">
            <div className="flex flex-wrap items-center gap-3 pb-4">
              <button
                type="button"
                onClick={() => setShowFilters((v) => !v)}
                className="lg:hidden flex items-center gap-1.5 rounded-full border border-[#D9CFBB] bg-white px-4 py-2 text-sm cursor-pointer"
              >
                {showFilters ? <X className="h-4 w-4" /> : <SlidersHorizontal className="h-4 w-4" />}
                Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
              </button>
              <div className="relative flex-1 min-w-[200px] max-w-md">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8A7F70]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by name, brand or type"
                  className="w-full rounded-full border border-[#D9CFBB] bg-white py-2 pl-10 pr-4 text-sm"
                />
              </div>
            </div>

            <div className="flex items-end justify-between gap-4 pb-5">
              <div>
                <h2 className={`${jakarta.className} text-2xl font-extrabold text-[#264653]`}>{listHeading}</h2>
                <p className="text-sm text-[#5C5246]">
                  {loading ? "Loading…" : `${visible.length} ${visible.length === 1 ? "item" : "items"}`}
                </p>
              </div>
              <SortMenu value={sort} options={SORT_OPTIONS} onChange={setSort} />
            </div>

            {error && (
              <div className="rounded-xl border border-[#F0C9C0] bg-[#FDECE8] px-4 py-3 text-sm text-[#B42318]">{error}</div>
            )}

            {!loading && !error && visible.length === 0 && (
              <div className="rounded-2xl border border-dashed border-[#D9CFBB] bg-white/60 px-6 py-14 text-center">
                <p className="font-semibold">Nothing matches those filters</p>
                <p className="mt-1 text-sm text-[#5C5246]">Clear a filter, try another tab, or search for something else.</p>
                <button
                  type="button"
                  onClick={() => { resetFilters(); setAudience("all"); }}
                  className="mt-4 rounded-full bg-[#264653] px-5 py-2 text-sm font-medium text-white cursor-pointer"
                >
                  Show everything
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">{visible.map(renderCard)}</div>
          </main>
        </div>
      </div>
      </>
      )}

      {view === "saved" && (
        <div className="mx-auto max-w-[900px] px-4 sm:px-8 py-8 min-h-[70vh]">
          <button
            type="button"
            onClick={() => setView("browse")}
            className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-[#264653] cursor-pointer hover:underline"
          >
            <ArrowLeft className="h-4 w-4" /> Back to browsing
          </button>
          <div className="pb-6">
            <h1 className={`${jakarta.className} text-3xl font-extrabold text-[#264653]`}>Saved items</h1>
            <p className="mt-1 text-sm text-[#5C5246]">
              Everything you&rsquo;ve saved, with its color, size and shelf. Swipe a row left to delete it, or use Edit for several at once.
            </p>
          </div>

          {savedItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D9CFBB] bg-white/60 px-6 py-14 text-center">
              <p className="font-semibold">Nothing saved yet</p>
              <p className="mt-1 text-sm text-[#5C5246]">Tap the heart on any item to keep it here.</p>
              <button
                type="button"
                onClick={() => setView("browse")}
                className="mt-4 rounded-full bg-[#264653] px-5 py-2 text-sm font-medium text-white cursor-pointer"
              >
                Browse the racks
              </button>
            </div>
          ) : (
            <>
              {/* edit + sort bar, above the list */}
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#E8DFCF] pb-3">
                {editMode ? (
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={allSelected}
                        onChange={toggleAll}
                        className="h-4 w-4 accent-[#264653]"
                      />
                      Select all
                    </label>
                    <span className="text-[#8A7F70]">{selectedItems.length} selected</span>
                    <button
                      type="button"
                      disabled={selectedItems.length === 0}
                      onClick={() => removeMany(selectedItems.map(({ f }) => f.favorite_id))}
                      className="flex items-center gap-1.5 rounded-full border border-[#F0C9C0] bg-[#FDECE8] px-4 py-1.5 font-medium text-[#C2410C] cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Trash2 className="h-4 w-4" /> Delete
                    </button>
                  </div>
                ) : (
                  <p className="text-sm text-[#1F1A14]">
                    Results: {sortedSaved.length} {sortedSaved.length === 1 ? "item" : "items"}
                  </p>
                )}

                <div className="flex items-center gap-2">
                  {editMode ? (
                    <button
                      type="button"
                      onClick={() => setEditMode(false)}
                      className="rounded-full bg-[#264653] px-5 py-2 text-sm font-medium text-white cursor-pointer"
                    >
                      Done
                    </button>
                  ) : (
                    <Dropdown
                      button={() => (
                        <>
                          <Pencil className="h-4 w-4 text-[#264653]" />
                          <span>Edit</span>
                          <ChevronDown className="h-4 w-4 text-[#5C5246]" />
                        </>
                      )}
                    >
                      {(close) => (
                        <>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => { setEditMode(true); close(); }}
                            className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-[#3D342B] cursor-pointer hover:bg-[#FBF7EE]"
                          >
                            <Check className="h-4 w-4" /> Select items
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              close();
                              if (window.confirm("Remove all saved items?")) removeMany(savedItems.map(({ f }) => f.favorite_id));
                            }}
                            className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-[#C2410C] cursor-pointer hover:bg-[#FDECE8]"
                          >
                            <Trash2 className="h-4 w-4" /> Remove all
                          </button>
                        </>
                      )}
                    </Dropdown>
                  )}
                  <SortMenu value={savedSort} options={SAVED_SORT_OPTIONS} onChange={setSavedSort} />
                </div>
              </div>

              <div className={`hidden sm:grid grid-cols-1 ${SAVED_COLS} gap-x-4 px-[17px] pb-2 text-xs font-semibold uppercase tracking-wide text-[#8A7F70]`}>
                <input
                  type="checkbox"
                  aria-label="Select all saved items"
                  checked={allSelected}
                  onChange={toggleAll}
                  className="h-4 w-4 cursor-pointer accent-[#264653]"
                />
                <span />
                <span>Item</span>
                <span>Price</span>
                <span>Availability</span>
              </div>
              <div className="space-y-3">{sortedSaved.map(({ f, p }) => renderSaved(f, p))}</div>

              {/* total of the checked items */}
              {selectedItems.length > 0 && (
                <div className="sticky bottom-4 z-20 mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EADFCB] bg-white px-5 py-3 shadow-lg">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#5C5246]">
                    <span className="font-semibold text-[#1F1A14]">
                      {selectedItems.length} {selectedItems.length === 1 ? "item" : "items"} selected
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedFavs(new Set())}
                      className="inline-flex items-center gap-1 rounded-full border border-[#D9CFBB] bg-[#FBF7EE] px-2.5 py-0.5 text-xs font-medium text-[#5C5246] cursor-pointer hover:bg-[#F1EADB]"
                    >
                      <X className="h-3 w-3" /> Clear
                    </button>
                    {unpricedCount > 0 && (
                      <span className="text-xs text-[#8A7F70]">
                        ({unpricedCount} without a price not counted)
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[#5C5246]">
                    Total{" "}
                    <span className={`${jakarta.className} text-xl font-extrabold text-[#264653]`}>{peso(selectedTotal)}</span>
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      )}

      </div>

      {/* ================= FOOTER ================= */}
      <footer className="mt-auto border-t border-[#E8DCC4] bg-[#F8F1E3]/80 backdrop-blur-xl">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-5 text-center text-xs sm:text-sm font-medium text-[#6B6056]">
          &copy; 2026, CloThRACK
        </div>
      </footer>

      {notice && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#264653] px-5 py-2.5 text-sm text-white shadow-lg"
        >
          {notice}
        </div>
      )}
    </div>
  );
}