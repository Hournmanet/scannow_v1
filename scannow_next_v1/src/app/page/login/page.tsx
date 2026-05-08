"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  CupSoda,
  Home,
  IceCream,
  Loader2,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Utensils,
} from "lucide-react";
import Footer from "../../components/Footer";
import Navbar1 from "../../components/Navbar1";
import {
  apiRequest,
  getStoredRestaurantId,
  ItemResponse,
  ListResponse,
  MenuItem,
  Order,
  Restaurant,
  storeRestaurant,
} from "@/lib/api";

type CategoryFilter = "all" | string;
type CartQuantities = Record<number, number>;

export default function CustomerMenuPage() {
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [cart, setCart] = useState<CartQuantities>({});
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [search, setSearch] = useState("");
  const [tableNumber, setTableNumber] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadMenu = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams(window.location.search);
      const queryRestaurantId = Number(params.get("restaurant"));
      let restaurantId =
        Number.isFinite(queryRestaurantId) && queryRestaurantId > 0
          ? queryRestaurantId
          : getStoredRestaurantId();

      if (!restaurantId) {
        const restaurants = await apiRequest<ListResponse<Restaurant>>(
          "/restaurants"
        );
        const firstRestaurant = restaurants.data[0];

        if (firstRestaurant) {
          restaurantId = firstRestaurant.id;
          storeRestaurant(firstRestaurant);
        }
      }

      if (!restaurantId) {
        setRestaurant(null);
        setMenuItems([]);
        return;
      }

      const restaurantResponse = await apiRequest<{ data: Restaurant }>(
        `/restaurants/${restaurantId}`
      );
      storeRestaurant(restaurantResponse.data);
      setRestaurant(restaurantResponse.data);

      const menuResponse = await apiRequest<ListResponse<MenuItem>>(
        `/restaurants/${restaurantId}/menu-items?available=true`
      );
      setMenuItems(menuResponse.data);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not load menu.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMenu();
  }, [loadMenu]);

  const categories = useMemo(() => {
    return Array.from(new Set(menuItems.map((item) => item.category))).filter(
      Boolean
    );
  }, [menuItems]);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();

    return menuItems.filter((item) => {
      const matchesCategory =
        category === "all" || item.category.toLowerCase() === category;
      const matchesSearch =
        !query ||
        [item.name, item.description, item.category]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(query));

      return matchesCategory && matchesSearch;
    });
  }, [category, menuItems, search]);

  const selectedItems = menuItems
    .map((item) => ({
      ...item,
      quantity: cart[item.id] ?? 0,
    }))
    .filter((item) => item.quantity > 0);

  const total = selectedItems.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity,
    0
  );

  const updateQuantity = (itemId: number, change: number) => {
    setCart((currentCart) => {
      const nextQuantity = Math.max(0, (currentCart[itemId] ?? 0) + change);
      const nextCart = { ...currentCart };

      if (nextQuantity === 0) {
        delete nextCart[itemId];
      } else {
        nextCart[itemId] = nextQuantity;
      }

      return nextCart;
    });
  };

  const submitOrder = async () => {
    if (!restaurant) {
      setError("Restaurant is not ready yet.");
      return;
    }

    if (selectedItems.length === 0) {
      setError("Please add at least one item to the cart.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await apiRequest<ItemResponse<Order>>(
        `/restaurants/${restaurant.id}/orders`,
        {
          method: "POST",
          body: JSON.stringify({
            table_number: tableNumber || null,
            customer_name: customerName || null,
            customer_phone: customerPhone || null,
            notes: notes || null,
            items: selectedItems.map((item) => ({
              menu_item_id: item.id,
              quantity: item.quantity,
            })),
          }),
        }
      );

      setSuccess(`Order ${response.data.order_number} sent successfully.`);
      setCart({});
      setTableNumber("");
      setCustomerName("");
      setCustomerPhone("");
      setNotes("");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not submit order.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#EFFFFF] font-sans text-slate-800">
      <Navbar1 />

      <div className="flex min-h-[calc(100vh-80px)] flex-col lg:flex-row">
        <div className="flex-1 overflow-y-auto px-5 py-6 md:px-8">
          <div className="mb-8 flex flex-wrap items-center gap-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#38b6ff] text-white shadow-lg shadow-[#38b6ff]/20">
              <Home size={20} />
            </div>

            <div className="relative max-w-md flex-1">
              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search menu"
                className="w-full rounded-full bg-white py-2 pl-10 pr-4 text-sm text-slate-700 shadow-sm outline-none ring-1 ring-slate-100 focus:ring-2 focus:ring-[#38b6ff]"
              />
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#38b6ff]" />
            </div>
          </div>

          <section className="mb-8 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-100">
            <div className="grid gap-4 p-5 md:grid-cols-[1.3fr_0.7fr] md:p-8">
              <div>
                <p className="mb-2 text-sm font-semibold text-[#38b6ff]">
                  Scan Now Menu
                </p>
                <h1 className="text-3xl font-bold text-slate-900">
                  {restaurant?.name ?? "Restaurant Menu"}
                </h1>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500">
                  {restaurant?.description ||
                    "Choose your items and send the order directly to the restaurant dashboard."}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {["/logo/chicken.jpg", "/logo/bay srob.jpg", "/logo/rice.jpg"].map(
                  (image) => (
                    <div
                      key={image}
                      className="h-24 overflow-hidden rounded-xl bg-slate-100 md:h-full"
                    >
                      <img
                        src={image}
                        alt="Menu preview"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )
                )}
              </div>
            </div>
          </section>

          <section className="mb-8">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-800">Categories</h2>
            </div>

            <div className="flex flex-wrap gap-3">
              <CategoryButton
                label="All"
                active={category === "all"}
                icon={<Utensils size={20} />}
                onClick={() => setCategory("all")}
              />
              {categories.map((itemCategory) => (
                <CategoryButton
                  key={itemCategory}
                  label={formatCategory(itemCategory)}
                  active={category === itemCategory}
                  icon={getCategoryIcon(itemCategory)}
                  onClick={() => setCategory(itemCategory)}
                />
              ))}
            </div>
          </section>

          {error && (
            <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-5 flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
              <CheckCircle2 size={18} />
              {success}
            </div>
          )}

          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-800">Menu Items</h2>
              <p className="text-sm text-slate-500">
                {filteredItems.length} available
              </p>
            </div>

            {loading ? (
              <div className="flex h-64 items-center justify-center rounded-2xl bg-white text-slate-500">
                <Loader2 className="mr-2 animate-spin" size={18} />
                Loading menu...
              </div>
            ) : !restaurant ? (
              <div className="rounded-2xl bg-white p-8 text-center text-slate-500 shadow-sm">
                No restaurant is available yet.
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="rounded-2xl bg-white p-8 text-center text-slate-500 shadow-sm">
                No menu items match your search.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {filteredItems.map((item) => (
                  <article
                    key={item.id}
                    className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-100"
                  >
                    <div className="h-44 bg-slate-100">
                      <img
                        src={item.image_url || "/logo/rice.jpg"}
                        alt={item.name}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="p-4">
                      <div className="mb-2 flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-bold text-slate-900">
                            {item.name}
                          </h3>
                          <p className="text-xs font-semibold uppercase text-[#38b6ff]">
                            {formatCategory(item.category)}
                          </p>
                        </div>
                        <span className="font-black text-slate-900">
                          ${Number(item.price).toFixed(2)}
                        </span>
                      </div>
                      <p className="min-h-10 text-sm leading-5 text-slate-500">
                        {item.description || "Freshly prepared for your table."}
                      </p>

                      <div className="mt-4 flex items-center justify-between">
                        <span className="text-xs text-slate-400">
                          {item.preparation_time_minutes
                            ? `${item.preparation_time_minutes} min`
                            : "Ready soon"}
                        </span>
                        <QuantityStepper
                          value={cart[item.id] ?? 0}
                          onIncrement={() => updateQuantity(item.id, 1)}
                          onDecrement={() => updateQuantity(item.id, -1)}
                        />
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="flex w-full flex-col border-l border-slate-100 bg-[#EFFFFF] p-6 lg:h-[calc(100vh-80px)] lg:w-96">
          <div className="mb-6 flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <ShoppingCart className="text-[#38b6ff]" size={22} />
              <h2 className="text-2xl font-bold text-[#1e3a8a]">My Cart</h2>
            </div>
            <span className="text-2xl font-bold text-[#1e3a8a]">
              ${total.toFixed(2)}
            </span>
          </div>

          <div className="mb-5 grid grid-cols-1 gap-3">
            <input
              type="text"
              value={tableNumber}
              onChange={(event) => setTableNumber(event.target.value)}
              placeholder="Table number"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#38b6ff]"
            />
            <input
              type="text"
              value={customerName}
              onChange={(event) => setCustomerName(event.target.value)}
              placeholder="Customer name"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#38b6ff]"
            />
            <input
              type="tel"
              value={customerPhone}
              onChange={(event) => setCustomerPhone(event.target.value)}
              placeholder="Phone"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#38b6ff]"
            />
            <textarea
              rows={3}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Order notes"
              className="resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#38b6ff]"
            />
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto pr-1">
            {selectedItems.length === 0 ? (
              <div className="rounded-xl bg-white p-5 text-center text-sm text-slate-500 shadow-sm">
                Your cart is empty.
              </div>
            ) : (
              selectedItems.map((item) => (
                <div key={item.id} className="flex items-center gap-4">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full bg-gray-100">
                    <img
                      src={item.image_url || "/logo/rice.jpg"}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-bold text-slate-800">
                      {item.name}
                    </h3>
                    <p className="text-sm font-medium text-slate-600">
                      ${Number(item.price).toFixed(2)}
                    </p>
                  </div>
                  <QuantityStepper
                    value={item.quantity}
                    onIncrement={() => updateQuantity(item.id, 1)}
                    onDecrement={() => updateQuantity(item.id, -1)}
                  />
                </div>
              ))
            )}
          </div>

          <button
            type="button"
            onClick={submitOrder}
            disabled={submitting || selectedItems.length === 0}
            className="mt-6 w-full rounded-xl bg-[#38b6ff] py-3 font-semibold text-white shadow-lg shadow-[#38b6ff]/30 transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Submitting..." : "Submit Order"}
          </button>
        </aside>
      </div>

      <Footer />
    </div>
  );
}

function CategoryButton({
  label,
  icon,
  active,
  onClick,
}: {
  label: string;
  icon: React.ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
        active
          ? "bg-[#38b6ff] text-white shadow-md shadow-[#38b6ff]/20"
          : "bg-white text-slate-600 shadow-sm ring-1 ring-slate-100 hover:text-[#38b6ff]"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function QuantityStepper({
  value,
  onIncrement,
  onDecrement,
}: {
  value: number;
  onIncrement: () => void;
  onDecrement: () => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={onDecrement}
        disabled={value === 0}
        className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40"
        aria-label="Decrease quantity"
      >
        <Minus size={16} />
      </button>
      <span className="w-6 text-center text-sm font-bold">{value}</span>
      <button
        type="button"
        onClick={onIncrement}
        className="flex h-8 w-8 items-center justify-center rounded-full bg-[#38b6ff] text-white transition hover:brightness-95"
        aria-label="Increase quantity"
      >
        <Plus size={16} />
      </button>
    </div>
  );
}

function formatCategory(category: string) {
  return category
    .split(/[\s_-]+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function getCategoryIcon(category: string) {
  const normalizedCategory = category.toLowerCase();

  if (normalizedCategory.includes("drink")) {
    return <CupSoda size={20} />;
  }

  if (
    normalizedCategory.includes("dessert") ||
    normalizedCategory.includes("desert")
  ) {
    return <IceCream size={20} />;
  }

  return <Utensils size={20} />;
}
