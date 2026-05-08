const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000/api";

function getApiOrigin(): string {
  try {
    const parsed = new URL(API_BASE_URL);
    return parsed.origin;
  } catch {
    return "";
  }
}

type ApiErrorBody = {
  message?: string;
  errors?: Record<string, string[]>;
};

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;

  constructor(message: string, status: number, errors?: Record<string, string[]>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

export type ApiUser = {
  id: number;
  name: string;
  email: string;
  email_verified_at?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type AuthResponse = {
  message: string;
  user: ApiUser;
};

export type Restaurant = {
  id: number;
  user_id?: number | null;
  name: string;
  slug: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  description?: string | null;
  logo_url?: string | null;
  primary_color?: string;
  qr_code_token?: string;
  menu_items_count?: number;
  orders_count?: number;
  created_at?: string;
  updated_at?: string;
};

export type MenuItem = {
  id: number;
  restaurant_id: number;
  name: string;
  category: "food" | "drinks" | "dessert" | string;
  description?: string | null;
  price: string;
  preparation_time_minutes?: number | null;
  image_url?: string | null;
  is_available: boolean;
  is_vegetarian: boolean;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
};

export type OrderItem = {
  id: number;
  order_id: number;
  menu_item_id?: number | null;
  item_name: string;
  quantity: number;
  unit_price: string;
  line_total: string;
  special_instructions?: string | null;
};

export type Order = {
  id: number;
  restaurant_id: number;
  order_number: string;
  table_number?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  status: "pending" | "completed" | "cancelled" | string;
  total_amount: string;
  notes?: string | null;
  items?: OrderItem[];
  created_at?: string;
  updated_at?: string;
};

export type ListResponse<T> = {
  data: T[];
};

export type ItemResponse<T> = {
  message?: string;
  data: T;
};

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
  const headers = new Headers(options.headers);
  const isFormData = options.body instanceof FormData;

  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }

  if (options.body && !isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const body = (await readJson(response)) as ApiErrorBody | T | null;

  if (!response.ok) {
    const errorBody = body as ApiErrorBody | null;
    const firstValidationMessage = errorBody?.errors
      ? Object.values(errorBody.errors).flat()[0]
      : undefined;

    throw new ApiError(
      firstValidationMessage ?? errorBody?.message ?? "Request failed.",
      response.status,
      errorBody?.errors
    );
  }

  return body as T;
}

async function readJson(response: Response): Promise<unknown | null> {
  const text = await response.text();

  if (!text) {
    return null;
  }

  return JSON.parse(text);
}

export function getStoredUser(): ApiUser | null {
  if (typeof window === "undefined") {
    return null;
  }

  const rawUser = window.localStorage.getItem("scannow_user");

  if (!rawUser) {
    return null;
  }

  try {
    return JSON.parse(rawUser) as ApiUser;
  } catch {
    window.localStorage.removeItem("scannow_user");
    return null;
  }
}

export function storeUser(user: ApiUser) {
  window.localStorage.setItem("scannow_user", JSON.stringify(user));
}

export function getStoredRestaurantId(): number | null {
  if (typeof window === "undefined") {
    return null;
  }

  const rawRestaurantId = window.localStorage.getItem("scannow_restaurant_id");
  const restaurantId = Number(rawRestaurantId);

  return Number.isFinite(restaurantId) && restaurantId > 0 ? restaurantId : null;
}

export function getStoredRestaurant(): Restaurant | null {
  if (typeof window === "undefined") {
    return null;
  }

  const rawRestaurant = window.localStorage.getItem("scannow_restaurant");

  if (!rawRestaurant) {
    return null;
  }

  try {
    return JSON.parse(rawRestaurant) as Restaurant;
  } catch {
    window.localStorage.removeItem("scannow_restaurant");
    return null;
  }
}

export function storeRestaurant(restaurant: Restaurant) {
  window.localStorage.setItem("scannow_restaurant_id", String(restaurant.id));
  window.localStorage.setItem("scannow_restaurant", JSON.stringify(restaurant));
}

export function resolveAssetUrl(path?: string | null): string {
  if (!path) {
    return "";
  }

  if (/^https?:\/\//i.test(path) || path.startsWith("data:")) {
    return path;
  }

  if (path.startsWith("/")) {
    const origin = getApiOrigin();
    return origin ? `${origin}${path}` : path;
  }

  return path;
}
