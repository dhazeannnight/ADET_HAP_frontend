"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { DM_Sans, Plus_Jakarta_Sans } from "next/font/google";
import { Search, MapPin, LogOut, SlidersHorizontal, ImageOff, X, ChevronDown, Heart } from "lucide-react";
import { getAccessToken, getUserRole, homeForRole, clearTokens } from "@/lib/auth";
import { CONFIG } from "@/lib/config";

const dmSans = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["700", "800"] });

const API_BASE =
  CONFIG.API_BASE_URL || process.env.NEXT_PUBLIC_API_URL || "https://adet-hap.onrender.com";

/* same videos the manager dashboard uses (public folder) */
const STORE_VIDEOS = ["/video1.mp4", "/video2.mp4", "/video3.mp4", "/video4.mp4"];

/* ---------- types ---------- */
interface Category { category_id: number; category_name: string }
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

/* ---------- navbar tabs ---------- */
type Audience = "all" | "men" | "women" | "teens" | "kids" | "babies";
const AUDIENCES: { key: Audience; label: string }[] = [
  { key: "all", label: "All" },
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

  /* hero video */
  const [activeVideo, setActiveVideo] = useState(0);
  const [brokenVideos, setBrokenVideos] = useState<Record<number, boolean>>({});
  const [reduceMotion, setReduceMotion] = useState(false);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const switching = useRef(false);

  useEffect(() => {
    setReduceMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    if (reduceMotion) return;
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
  }, [activeVideo, reduceMotion]);

  const nextVideo = () => {
    if (switching.current) return;
    switching.current = true;
    setActiveVideo((i) => (i + 1) % STORE_VIDEOS.length);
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
        const [cat, prod, size, color, vari] = await Promise.all([
          get<Category>("/category"),
          get<Product>("/product"),
          get<SizeItem>("/sizes"),
          get<ColorItem>("/color"),
          get<Variant>("/product_variant"),
        ]);
        setCategories(cat);
        setProducts(prod);
        setSizes(size);
        setColors(color);
        setVariants(vari);
      } catch {
        setError("We couldn't load the racks right now. Please refresh and try again.");
      } finally {
        setLoading(false);
      }
    })();
  }, [router]);

  /* ---- lookups ---- */
  const colorMap = useMemo(() => new Map(colors.map((c) => [c.color_id, c])), [colors]);
  const sizeMap = useMemo(() => new Map(sizes.map((s) => [s.size_id, s])), [sizes]);
  const catMap = useMemo(() => new Map(categories.map((c) => [c.category_id, c])), [categories]);

  const variantsByProduct = useMemo(() => {
    const m = new Map<number, Variant[]>();
    variants.forEach((v) => m.set(v.product_id, [...(m.get(v.product_id) ?? []), v]));
    return m;
  }, [variants]);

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
    scrollToProducts();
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

  const activeLabel = AUDIENCES.find((a) => a.key === audience)?.label ?? "All";
  const rackCount = new Set(variants.map((v) => v.variant_location).filter(Boolean)).size;

  /* ---- one product card ---- */
  const renderCard = (p: Product) => {
    const pv = variantsByProduct.get(p.product_id) ?? [];
    const colorList = Array.from(new Set(pv.map((v) => v.color_id)));
    const firstMatch = pv.find(variantMatches) ?? pv[0];
    const picked = pickedColor[p.product_id];
    const activeColorId = picked !== undefined && colorList.includes(picked) ? picked : firstMatch?.color_id;
    const forColor = pv.filter((v) => v.color_id === activeColorId);
    const total = forColor.reduce((s, v) => s + qtyOf(v), 0);
    const status = availOf(total);
    const stocked = forColor.find((v) => qtyOf(v) > 0) ?? forColor[0];
    const shelf = stocked?.variant_location || "Ask a staff member";
    const image =
      forColor.find((v) => v.variant_image)?.variant_image ||
      customImages[`variant-${p.product_id}-${activeColorId}`] ||
      p.product_image ||
      customImages[`product-${p.product_id}`] ||
      "";

    return (
      <article key={p.product_id} className="bg-white rounded-2xl border border-[#EADFCB] overflow-hidden flex flex-col">
        {/* photo fills the whole top of the card, no padding or bands */}
        <div className="relative aspect-[4/5] bg-[#F1EADB]">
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
              {forColor.map((v) => (
                <span
                  key={`${v.size_id}-${v.color_id}-${v.variant_id ?? ""}`}
                  title={`${qtyOf(v)} available`}
                  className={`rounded-full border px-2.5 py-0.5 text-xs ${qtyOf(v) > 0 ? "border-[#264653]/30 text-[#264653]" : "border-[#E5DCCB] text-[#B8AD97] line-through"}`}
                >
                  {sizeMap.get(v.size_id)?.size_name ?? `Size ${v.size_id}`}
                </span>
              ))}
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

  /* ---- page ---- */
  return (
    <div className={`${dmSans.className} min-h-screen bg-[#FBF7EE] text-[#1F1A14]`}>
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
              return (
                <button
                  key={a.key}
                  type="button"
                  aria-current={on ? "page" : undefined}
                  onClick={() => pickAudience(a.key)}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium cursor-pointer transition-colors ${on ? "bg-[#264653] text-white" : "text-[#3D342B] hover:bg-[#264653]/10"}`}
                >
                  {a.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 py-3">
            <button
              type="button"
              disabled
              title="Saved items (coming soon)"
              aria-label="Saved items"
              className="relative grid h-9 w-9 place-items-center rounded-full border border-[#E8DCC4] text-[#8A7F70] cursor-not-allowed"
            >
              <Heart className="h-[18px] w-[18px]" />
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
                      setBrokenVideos((prev) => ({ ...prev, [idx]: true }));
                      if (isActive && Object.keys(brokenVideos).length < STORE_VIDEOS.length - 1) nextVideo();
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

        <div className="relative z-30 mx-auto w-full max-w-[1440px] px-4 sm:px-8 py-12 sm:py-16 flex flex-col justify-end">
          <h1 className={`${jakarta.className} max-w-3xl text-4xl sm:text-6xl font-extrabold leading-[1.05] text-white`}>
            See what&rsquo;s on our racks before you come in
          </h1>
          <p className="mt-5 max-w-xl text-base sm:text-lg text-white/85">
            Browse by who it&rsquo;s for, check what&rsquo;s in stock, and note the shelf. Everything here is in our store.
          </p>
          {!loading && !error && (
            <p className="mt-3 text-sm text-white/65">
              {shown.length} {shown.length === 1 ? "style" : "styles"} across {rackCount} {rackCount === 1 ? "rack" : "racks"} and shelves right now.
            </p>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={scrollToProducts}
              className="rounded-full bg-[#FFE22E] px-6 py-2.5 text-sm font-semibold text-[#1F1A14] cursor-pointer"
            >
              Browse the racks
            </button>
            {categories.map((c) => (
              <button
                key={c.category_id}
                type="button"
                onClick={() => jumpToCategory(c.category_id)}
                className="rounded-full border border-white/40 bg-white/10 px-4 py-2 text-sm text-white backdrop-blur hover:bg-white/20 cursor-pointer"
              >
                {c.category_name}
              </button>
            ))}
          </div>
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
                <h2 className={`${jakarta.className} text-2xl font-extrabold text-[#264653]`}>{activeLabel}</h2>
                <p className="text-sm text-[#5C5246]">
                  {loading ? "Loading…" : `${visible.length} ${visible.length === 1 ? "item" : "items"}`}
                </p>
              </div>
              <label className="relative flex items-center gap-2 text-sm text-[#5C5246]">
                <span>Sort by</span>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortKey)}
                  className="appearance-none rounded-full border border-[#D9CFBB] bg-white py-2 pl-4 pr-9 text-sm text-[#1F1A14] cursor-pointer"
                >
                  {SORT_OPTIONS.map((o) => (
                    <option key={o.key} value={o.key}>{o.label}</option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-[#5C5246]" />
              </label>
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
    </div>
  );
}