"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ChevronDown,
  CircleCheck,
  CircleX,
  Eye,
  ReceiptText,
  Search,
  Timer,
  Trash2,
} from "lucide-react";
import {
  apiRequest,
  getStoredRestaurantId,
  ListResponse,
  Order,
  resolveAssetUrl,
  Restaurant,
  storeRestaurant,
} from "@/lib/api";

type OrderStatus = "all" | "pending" | "completed" | "cancelled";

type OrdersResponse = ListResponse<Order> & {
  summary: {
    total: number;
    pending: number;
    completed: number;
    cancelled: number;
  };
};

const emptySummary = {
  total: 0,
  pending: 0,
  completed: 0,
  cancelled: 0,
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [summary, setSummary] = useState(emptySummary);
  const [status, setStatus] = useState<OrderStatus>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      let restaurantId = getStoredRestaurantId();

      if (!restaurantId) {
        const restaurants = await apiRequest<ListResponse<Restaurant>>(
          "/restaurants"
        );
        const firstRestaurant = restaurants.data[0];

        if (firstRestaurant) {
          storeRestaurant(firstRestaurant);
          restaurantId = firstRestaurant.id;
          setRestaurant(firstRestaurant);
        }
      }

      if (!restaurantId) {
        setOrders([]);
        setSummary(emptySummary);
        setRestaurant(null);
        return;
      }

      const restaurantResponse = await apiRequest<{ data: Restaurant }>(
        `/restaurants/${restaurantId}`
      );
      setRestaurant(restaurantResponse.data);

      const params = new URLSearchParams();
      if (status !== "all") {
        params.set("status", status);
      }

      const suffix = params.toString() ? `?${params.toString()}` : "";
      const response = await apiRequest<OrdersResponse>(
        `/restaurants/${restaurantId}/orders${suffix}`
      );

      setSummary(response.summary);
      setOrders(response.data);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not load orders.");
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const visibleOrders = orders.filter((order) => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return true;
    }

    return [
      order.order_number,
      order.table_number,
      order.customer_name,
      order.total_amount,
    ]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(query));
  });

  const updateStatus = async (orderId: number, nextStatus: string) => {
    try {
      const response = await apiRequest<{ data: Order }>(
        `/orders/${orderId}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: nextStatus }),
        }
      );

      setOrders((currentOrders) =>
        currentOrders.map((order) =>
          order.id === orderId ? response.data : order
        )
      );
      loadOrders();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not update order.");
    }
  };

  const deleteOrder = async (orderId: number) => {
    const confirmed = window.confirm("Delete this order?");

    if (!confirmed) {
      return;
    }

    try {
      await apiRequest(`/orders/${orderId}`, { method: "DELETE" });
      setOrders((currentOrders) =>
        currentOrders.filter((order) => order.id !== orderId)
      );
      loadOrders();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not delete order.");
    }
  };

  const viewOrder = (order: Order) => {
    window.alert(
      [
        `Order: ${order.order_number}`,
        `Table: ${order.table_number || "-"}`,
        `Customer: ${order.customer_name || "Guest"}`,
        `Status: ${order.status}`,
        `Total: $${Number(order.total_amount).toFixed(2)}`,
        order.items?.length
          ? `Items: ${order.items
              .map((item) => `${item.item_name} x${item.quantity}`)
              .join(", ")}`
          : "Items: No items",
      ].join("\n")
    );
  };

  return (
    <div className="flex-1 h-screen overflow-y-auto">
      <div className="flex-1 p-8 overflow-y-auto">
        <header className="mb-4 mt-[-10] flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Order</h1>
            {restaurant && (
              <p className="mt-1 text-sm text-slate-500">{restaurant.name}</p>
            )}
          </div>
          <div className="flex items-center gap-6">
            <div className="relative">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                size={18}
              />
              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search..."
                className="w-72 rounded-xl border border-slate-100 bg-white py-2.5 pl-10 pr-4 text-black shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((value) => !value)}
                className="h-10 w-10 cursor-pointer overflow-hidden rounded-full border-2 border-white bg-slate-100 shadow-md transition-transform hover:scale-105"
                title="Open profile"
              >
                <img
                  src={resolveAssetUrl(restaurant?.logo_url) || "/logo/logo.png"}
                  alt={restaurant?.name ? `${restaurant.name} logo` : "Restaurant logo"}
                  className="block h-full w-full object-cover object-center"
                  onError={(event) => {
                    event.currentTarget.src = "/logo/logo.png";
                  }}
                />
              </button>
              {profileOpen && (
                <div className="absolute right-0 top-12 z-20 w-72 rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
                  <div className="mb-3 flex items-center gap-3">
                    <div className="h-12 w-12 overflow-hidden rounded-full border border-slate-200">
                      <img
                        src={resolveAssetUrl(restaurant?.logo_url) || "/logo/logo.png"}
                        alt="Restaurant logo"
                        className="h-full w-full object-cover"
                        onError={(event) => {
                          event.currentTarget.src = "/logo/logo.png";
                        }}
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-800">
                        {restaurant?.name || "Your restaurant"}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {restaurant?.email || "No email"}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <Link
                      href="/page/about_your_restaurant"
                      className="rounded-lg border border-slate-300 px-3 py-2 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      View Profile
                    </Link>
                    <Link
                      href="/page/about_your_restaurant"
                      className="rounded-lg bg-[#61A9E5] px-3 py-2 text-center text-xs font-semibold text-white hover:bg-[#2e9be0]"
                    >
                      Edit Profile
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="mb-5 grid grid-cols-1 gap-5 md:grid-cols-4">
          <StatCard
            icon={<ReceiptText size={25} />}
            label="Total Orders"
            value={String(summary.total)}
            color="bg-blue-50 text-blue-500"
          />
          <StatCard
            icon={<Timer size={30} />}
            label="Pending Order"
            value={String(summary.pending)}
            color="bg-sky-50 text-yellow-500"
          />
          <StatCard
            icon={<CircleCheck size={25} />}
            label="Completed"
            value={String(summary.completed)}
            color="bg-blue-50 text-green-500"
          />
          <StatCard
            icon={<CircleX size={25} />}
            label="Cancel"
            value={String(summary.cancelled)}
            color="bg-blue-50 text-red-400"
          />
        </div>

        <h3 className="text-lg font-bold text-slate-800">Order Overview</h3>

        <div className="mt-2 rounded-sm border border-slate-100 bg-white shadow-sm">
          <div className="flex flex-wrap items-center gap-2 p-3">
            {(["all", "pending", "completed", "cancelled"] as const).map(
              (value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setStatus(value)}
                  className={`flex h-8 min-w-20 items-center justify-center rounded px-3 text-sm capitalize ${
                    status === value
                      ? "bg-[#61A9E5] text-white"
                      : "bg-sky-100 text-black"
                  }`}
                >
                  {value}
                </button>
              )
            )}
          </div>

          {error && (
            <div className="mx-3 mb-3 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="overflow-x-auto border-t">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead className="bg-slate-50 text-slate-800">
                <tr>
                  <th className="px-4 py-3 font-bold">Order ID</th>
                  <th className="px-4 py-3 font-bold">Customer</th>
                  <th className="px-4 py-3 font-bold">Items</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                  <th className="px-4 py-3 font-bold">Date</th>
                  <th className="px-4 py-3 font-bold">Action</th>
                </tr>
              </thead>
              <tbody>
                {!restaurant && !loading ? (
                  <tr>
                    <td className="px-4 py-10 text-center text-slate-500" colSpan={6}>
                      Create a restaurant before viewing orders.
                    </td>
                  </tr>
                ) : loading ? (
                  <tr>
                    <td className="px-4 py-10 text-center text-slate-500" colSpan={6}>
                      Loading orders...
                    </td>
                  </tr>
                ) : visibleOrders.length === 0 ? (
                  <tr>
                    <td className="px-4 py-10 text-center text-slate-500" colSpan={6}>
                      No orders yet.
                    </td>
                  </tr>
                ) : (
                  visibleOrders.map((order) => (
                    <tr key={order.id} className="border-t">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-black">
                          {order.table_number || "Table"}
                        </p>
                        <p className="text-xs text-gray-400">
                          {order.order_number}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-black">
                          {order.customer_name || "Guest"}
                        </p>
                        <p className="text-xs text-gray-400">
                          ${Number(order.total_amount).toFixed(2)}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-black">
                        {order.items?.length
                          ? order.items
                              .map((item) => `${item.item_name} x${item.quantity}`)
                              .join(", ")
                          : "No items"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="relative flex h-8 w-32 items-center rounded-xl bg-green-100 px-1">
                          <ChevronDown
                            size={16}
                            className="text-black pointer-events-none"
                          />
                          <select
                            value={order.status}
                            onChange={(event) =>
                              updateStatus(order.id, event.target.value)
                            }
                            className="absolute inset-0 h-full w-full cursor-pointer appearance-none bg-transparent pl-6 text-xs text-black outline-none"
                          >
                            <option value="pending">Pending</option>
                            <option value="completed">Completed</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-black">
                          {order.created_at
                            ? new Date(order.created_at).toLocaleDateString()
                            : "-"}
                        </p>
                        <p className="text-xs text-gray-400">
                          {order.created_at
                            ? new Date(order.created_at).toLocaleTimeString()
                            : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => viewOrder(order)}
                            className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100"
                            title="View"
                          >
                            <Eye size={18} />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteOrder(order.id)}
                            className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-50 text-red-500 transition-colors hover:bg-red-100"
                            title="Delete"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="flex items-center gap-5 rounded-[12px] border border-slate-100 bg-white p-6 shadow-sm transition-shadow hover:shadow-md">
      <div
        className={`flex h-14 w-14 items-center justify-center rounded-2xl ${color}`}
      >
        {icon}
      </div>
      <div>
        <p className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-400">
          {label}
        </p>
        <p className="text-2xl font-black text-slate-800">{value}</p>
      </div>
    </div>
  );
}
