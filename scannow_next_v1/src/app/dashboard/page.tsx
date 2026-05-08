"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import {
  ChevronDown,
  DollarSign,
  Search,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import {
  apiRequest,
  getStoredRestaurantId,
  ListResponse,
  MenuItem,
  Order,
  resolveAssetUrl,
  Restaurant,
  storeRestaurant,
} from "@/lib/api";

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

export default function Dashboard() {
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [summary, setSummary] = useState(emptySummary);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [chartReady, setChartReady] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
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
          restaurantId = firstRestaurant.id;
          storeRestaurant(firstRestaurant);
        }
      }

      if (!restaurantId) {
        setRestaurant(null);
        setOrders([]);
        setMenuItems([]);
        setSummary(emptySummary);
        return;
      }

      const [restaurantResponse, menuResponse, ordersResponse] =
        await Promise.all([
          apiRequest<{ data: Restaurant }>(`/restaurants/${restaurantId}`, {
            cache: "no-store",
          }),
          apiRequest<ListResponse<MenuItem>>(
            `/restaurants/${restaurantId}/menu-items`
          ),
          apiRequest<OrdersResponse>(`/restaurants/${restaurantId}/orders`),
        ]);

      setRestaurant(restaurantResponse.data);
      storeRestaurant(restaurantResponse.data);
      setMenuItems(menuResponse.data);
      setOrders(ordersResponse.data);
      setSummary(ordersResponse.summary);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Could not load dashboard."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setChartReady(true);
    loadDashboard();
  }, [loadDashboard]);

  const totalSales = useMemo(() => {
    return orders
      .filter((order) => order.status !== "cancelled")
      .reduce((sum, order) => sum + Number(order.total_amount), 0);
  }, [orders]);

  const completedRevenue = useMemo(() => {
    return orders
      .filter((order) => order.status === "completed")
      .reduce((sum, order) => sum + Number(order.total_amount), 0);
  }, [orders]);

  const chartData = useMemo(() => {
    const formatter = new Intl.DateTimeFormat("en", { month: "short" });
    const months = Array.from({ length: 6 }, (_, index) => {
      const date = new Date();
      date.setMonth(date.getMonth() - (5 - index));

      return {
        key: `${date.getFullYear()}-${date.getMonth()}`,
        month: formatter.format(date),
        sales: 0,
      };
    });
    const monthIndex = new Map(months.map((month) => [month.key, month]));

    orders.forEach((order) => {
      if (!order.created_at || order.status === "cancelled") {
        return;
      }

      const date = new Date(order.created_at);
      const key = `${date.getFullYear()}-${date.getMonth()}`;
      const month = monthIndex.get(key);

      if (month) {
        month.sales += Number(order.total_amount);
      }
    });

    return months;
  }, [orders]);

  const topItems = useMemo(() => {
    const totals = new Map<
      string,
      { name: string; quantity: number; revenue: number; image?: string | null }
    >();
    const imageByName = new Map(
      menuItems.map((item) => [item.name, item.image_url])
    );

    orders.forEach((order) => {
      order.items?.forEach((item) => {
        const current = totals.get(item.item_name) ?? {
          name: item.item_name,
          quantity: 0,
          revenue: 0,
          image: imageByName.get(item.item_name),
        };

        current.quantity += item.quantity;
        current.revenue += Number(item.line_total);
        totals.set(item.item_name, current);
      });
    });

    return Array.from(totals.values())
      .sort((first, second) => second.quantity - first.quantity)
      .slice(0, 4);
  }, [menuItems, orders]);

  return (
    <div className="flex min-h-screen bg-[#EFFFFF]">
      <main className="flex-1 overflow-y-auto p-8">
        <header className="mb-4 mt-[-10px] flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Dashboard</h1>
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
                  <p className="mb-1 text-xs text-slate-500">
                    {restaurant?.phone || "No phone number"}
                  </p>
                  <p className="line-clamp-2 text-xs text-slate-400">
                    {restaurant?.address || "No address"}
                  </p>
                  <div className="mt-4 flex gap-2">
                    <Link
                      href="/page/about_your_restaurant"
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      View Profile
                    </Link>
                    <Link
                      href="/page/about_your_restaurant"
                      className="flex-1 rounded-lg bg-[#61A9E5] px-3 py-2 text-center text-xs font-semibold text-white hover:bg-[#2e9be0]"
                    >
                      Edit Profile
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {!restaurant && !loading && (
          <div className="mb-4 rounded-lg border border-sky-200 bg-white px-4 py-3 text-sm text-slate-600">
            Create a restaurant profile to see live dashboard data.
          </div>
        )}

        <div className="mb-5 grid grid-cols-1 gap-6 md:grid-cols-3">
          <StatCard
            icon={<DollarSign size={22} />}
            label="Total Sales"
            value={loading ? "..." : formatCurrency(totalSales)}
            color="bg-blue-50 text-blue-500"
          />
          <StatCard
            icon={<ShoppingBag size={22} />}
            label="Orders"
            value={loading ? "..." : String(summary.total)}
            color="bg-sky-50 text-sky-400"
          />
          <StatCard
            icon={<TrendingUp size={22} />}
            label="Revenue"
            value={loading ? "..." : formatCurrency(completedRevenue)}
            color="bg-blue-50 text-blue-600"
          />
        </div>

        <div className="mb-[-10px] grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="rounded-[24px] border border-slate-100 bg-white p-7 shadow-sm lg:col-span-2">
            <div className="mb-8 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">
                Sales Overview
              </h3>
              <button
                type="button"
                className="flex items-center gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600"
              >
                Monthly <ChevronDown size={14} />
              </button>
            </div>

            <div className="h-[300px] min-h-[300px] w-full min-w-0">
              {chartReady ? (
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient
                        id="colorSales"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor="#3b82f6"
                          stopOpacity={0.1}
                        />
                        <stop
                          offset="95%"
                          stopColor="#3b82f6"
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#f1f5f9"
                    />
                    <XAxis
                      dataKey="month"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#94a3b8", fontSize: 12 }}
                      dy={10}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#94a3b8", fontSize: 12 }}
                      tickFormatter={(value) => `$${Number(value).toLocaleString()}`}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "12px",
                        border: "none",
                        boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)",
                      }}
                      formatter={(value) => [
                        `$${Number(value).toLocaleString()}`,
                        "Sales",
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="sales"
                      stroke="#3b82f6"
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#colorSales)"
                      dot={{
                        r: 4,
                        fill: "#3b82f6",
                        strokeWidth: 2,
                        stroke: "#fff",
                      }}
                      activeDot={{ r: 6, strokeWidth: 0 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-slate-400">
                  Loading chart...
                </div>
              )}
            </div>

            <div className="mt-6 flex items-center gap-2">
              <span className="font-bold text-green-500">
                {summary.pending} pending
              </span>
              <span className="text-sm font-medium text-slate-400">
                orders waiting for action
              </span>
            </div>
          </div>

          <div className="rounded-[24px] border border-slate-100 bg-white p-7 shadow-sm">
            <h3 className="mb-8 text-lg font-bold text-slate-800">
              Top Selling Items
            </h3>
            <div className="space-y-7">
              {topItems.length === 0 ? (
                <div className="rounded-xl bg-slate-50 p-5 text-center text-sm text-slate-500">
                  No order data yet.
                </div>
              ) : (
                topItems.map((item) => (
                  <FoodItem
                    key={item.name}
                    img={item.image || "/logo/bay srob.jpg"}
                    name={item.name}
                    sales={item.quantity}
                    progress={Math.min(100, item.quantity * 10)}
                  />
                ))
              )}
            </div>
          </div>
        </div>
      </main>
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
    <div className="flex items-center gap-5 rounded-[24px] border border-slate-100 bg-white p-6 shadow-sm transition-shadow hover:shadow-md">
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

function FoodItem({
  img,
  name,
  sales,
  progress,
}: {
  img: string;
  name: string;
  sales: number;
  progress: number;
}) {
  return (
    <div className="flex items-center gap-4">
      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl shadow-sm">
        <img src={img} alt={name} className="h-full w-full object-cover" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center justify-between">
          <span className="truncate text-[15px] font-bold text-slate-800">
            {name}
          </span>
          <span className="text-[15px] font-black text-slate-800">
            {sales}
          </span>
        </div>
        <p className="mb-3 text-xs font-medium text-slate-400">
          {sales} sales
        </p>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-blue-400 transition-all duration-1000"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);
}
