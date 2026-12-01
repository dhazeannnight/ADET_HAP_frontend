export const CONFIG = {
  API_BASE_URL:
    process.env.NEXT_PUBLIC_API_BASE_URL || "https://adet-hap.onrender.com",
  STORAGE_KEYS: {
    ACCESS_TOKEN: "accessToken",
    REFRESH_TOKEN: "refreshToken",
  },
  ROUTES: {
    HOME: "/",
    LOGIN: "/login",
    REGISTER: "/register",
    DASHBOARD: "/dashboard",
  },
  ENDPOINTS: {
    LOGIN: "/auth/login",
    REGISTER: "/auth/register",
    USERS: "/users",
    EMPLOYEE: "/employee",
    CATEGORY: "/category",
    PRODUCT: "/product",
    SIZES: "/sizes",
    COLOR: "/color",
    PRODUCT_VARIANT: "/product_variant",
    SUPPLIER: "/supplier",
    PURCHASE_ORDER: "/purchase_order",
    PRODUCT_PURCHASE: "/product_purchase",
  },
} as const;