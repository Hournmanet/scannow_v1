"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  ChevronDown,
  CookingPot,
  Eye,
  HandPlatter,
  ImagePlus,
  Layers,
  Pencil,
  Search,
  Trash2,
} from "lucide-react";
import {
  apiRequest,
  getStoredRestaurantId,
  ListResponse,
  MenuItem,
  Restaurant,
  resolveAssetUrl,
  storeRestaurant,
  ItemResponse,
} from "@/lib/api";

type CategoryFilter = "all" | "food" | "drinks" | "dessert";

export default function Menu() {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [editImageFile, setEditImageFile] = useState<File | null>(null);
  const [editImagePreview, setEditImagePreview] = useState("");
  const [editForm, setEditForm] = useState({
    name: "",
    category: "food" as CategoryFilter,
    description: "",
    price: "",
    preparationTime: "",
    imageUrl: "",
    isAvailable: true,
    isVegetarian: false,
  });
  const editFileInputRef = useRef<HTMLInputElement>(null);

  const loadMenu = useCallback(async () => {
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
        setItems([]);
        setRestaurant(null);
        return;
      }

      const restaurantResponse = await apiRequest<{ data: Restaurant }>(
        `/restaurants/${restaurantId}`
      );
      setRestaurant(restaurantResponse.data);

      const params = new URLSearchParams();
      if (category !== "all") {
        params.set("category", category);
      }
      if (search.trim()) {
        params.set("search", search.trim());
      }

      const suffix = params.toString() ? `?${params.toString()}` : "";
      const menuItems = await apiRequest<ListResponse<MenuItem>>(
        `/restaurants/${restaurantId}/menu-items${suffix}`
      );
      setItems(menuItems.data);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not load menu.");
    } finally {
      setLoading(false);
    }
  }, [category, search]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      loadMenu();
    }, 150);

    return () => window.clearTimeout(timeout);
  }, [loadMenu]);

  const totalCategories = useMemo(
    () => new Set(items.map((item) => item.category)).size,
    [items]
  );
  const availableItems = items.filter((item) => item.is_available).length;

  const deleteItem = async (itemId: number) => {
    const confirmed = window.confirm("Delete this menu item?");

    if (!confirmed) {
      return;
    }

    try {
      await apiRequest(`/menu-items/${itemId}`, { method: "DELETE" });
      setItems((currentItems) =>
        currentItems.filter((item) => item.id !== itemId)
      );
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not delete item.");
    }
  };

  const viewItem = (item: MenuItem) => {
    window.alert(
      [
        `Name: ${item.name}`,
        `Category: ${item.category}`,
        `Price: $${Number(item.price).toFixed(2)}`,
        `Status: ${item.is_available ? "Available" : "Unavailable"}`,
        item.description ? `Description: ${item.description}` : null,
      ]
        .filter(Boolean)
        .join("\n")
    );
  };

  const openEditModal = (item: MenuItem) => {
    setError(null);
    setEditingItem(item);
    setEditImageFile(null);
    setEditImagePreview("");
    if (editFileInputRef.current) {
      editFileInputRef.current.value = "";
    }
    setEditForm({
      name: item.name,
      category: (item.category as CategoryFilter) ?? "food",
      description: item.description ?? "",
      price: item.price ? String(item.price) : "",
      preparationTime: item.preparation_time_minutes
        ? String(item.preparation_time_minutes)
        : "",
      imageUrl: item.image_url ?? "",
      isAvailable: item.is_available,
      isVegetarian: item.is_vegetarian,
    });
  };

  const closeEditModal = () => {
    if (savingEdit) {
      return;
    }
    setEditImageFile(null);
    setEditImagePreview("");
    if (editFileInputRef.current) {
      editFileInputRef.current.value = "";
    }
    setEditingItem(null);
  };

  const submitEdit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!editingItem) {
      return;
    }

    try {
      setSavingEdit(true);
      setError(null);

      const useMultipart = Boolean(editImageFile);
      const response = useMultipart
        ? await (() => {
            const formData = new FormData();
            formData.append("_method", "PATCH");
            formData.append("name", editForm.name);
            formData.append("category", editForm.category);
            formData.append("price", String(Number(editForm.price)));
            formData.append("is_available", editForm.isAvailable ? "1" : "0");
            formData.append("is_vegetarian", editForm.isVegetarian ? "1" : "0");
            formData.append("description", editForm.description || "");
            formData.append(
              "preparation_time_minutes",
              editForm.preparationTime ? String(Number(editForm.preparationTime)) : ""
            );
            formData.append("image", editImageFile as File);
            formData.append("image_url", "");

            return apiRequest<ItemResponse<MenuItem>>(`/menu-items/${editingItem.id}`, {
              method: "POST",
              body: formData,
            });
          })()
        : await apiRequest<ItemResponse<MenuItem>>(`/menu-items/${editingItem.id}`, {
            method: "PATCH",
            body: JSON.stringify({
              name: editForm.name,
              category: editForm.category,
              description: editForm.description || null,
              price: Number(editForm.price),
              preparation_time_minutes: editForm.preparationTime
                ? Number(editForm.preparationTime)
                : null,
              image_url: editForm.imageUrl || null,
              is_available: editForm.isAvailable,
              is_vegetarian: editForm.isVegetarian,
            }),
          });

      setItems((currentItems) =>
        currentItems.map((currentItem) =>
          currentItem.id === editingItem.id ? response.data : currentItem
        )
      );
      setEditingItem(null);
      setEditImageFile(null);
      setEditImagePreview("");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not update item.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleEditImageFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      event.target.value = "";
      return;
    }

    setEditImageFile(file);
    setEditForm((current) => ({ ...current, imageUrl: "" }));

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setEditImagePreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex-1 h-screen overflow-y-auto">
      <div className="flex-1 p-8 overflow-y-auto">
        <header className="mb-4 mt-[-10] flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Menu</h1>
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

        <div className="mb-5 grid grid-cols-1 gap-6 md:grid-cols-3">
          <StatCard
            icon={<CookingPot size={22} />}
            label="Total Dishes"
            value={String(items.length)}
            color="bg-blue-50 text-blue-500"
          />
          <StatCard
            icon={<HandPlatter size={25} />}
            label="Available"
            value={String(availableItems)}
            color="bg-sky-50 text-sky-400"
          />
          <StatCard
            icon={<Layers size={22} />}
            label="Categories"
            value={String(totalCategories)}
            color="bg-blue-50 text-blue-600"
          />
        </div>

        <div className="flex justify-between">
          <h3 className="text-lg font-bold text-slate-800">Menu Overview</h3>
          <Link
            href="/page/login/qrcode"
            className="flex h-10 w-40 items-center justify-center rounded-md bg-[#61A9E5] text-white hover:bg-[#2e9be0]"
          >
            Show Qr
          </Link>
        </div>

        <div className="mt-2 rounded-sm border border-slate-100 bg-white shadow-sm">
          <div className="flex items-center justify-between gap-3 p-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCategory("all")}
                className={`flex h-7 w-20 items-center justify-center rounded text-xs ${
                  category === "all"
                    ? "bg-[#61A9E5] text-white"
                    : "bg-sky-100 text-black"
                }`}
              >
                All
              </button>
              <div className="relative flex h-7 w-28 items-center rounded bg-sky-100 px-1 hover:shadow-md">
                <ChevronDown
                  size={16}
                  className="text-black pointer-events-none"
                />
                <select
                  value={category}
                  onChange={(event) =>
                    setCategory(event.target.value as CategoryFilter)
                  }
                  className="absolute inset-0 h-full w-full cursor-pointer appearance-none bg-transparent pl-6 text-xs text-black outline-none"
                >
                  <option value="all">All</option>
                  <option value="food">Food</option>
                  <option value="dessert">Dessert</option>
                  <option value="drinks">Drinks</option>
                </select>
              </div>
            </div>

            <Link
              href="/dashboard/menu/food"
              className="flex h-7 w-24 items-center justify-center rounded bg-[#61A9E5] text-xs text-white hover:bg-[#2e9be0]"
            >
              Add Dish
            </Link>
          </div>

          {error && (
            <div className="mx-3 mb-3 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          {!restaurant && !loading ? (
            <div className="flex h-60 flex-col items-center justify-center gap-3 border-t text-center">
              <p className="text-slate-600">
                Create your restaurant profile before adding menu items.
              </p>
              <Link
                href="/page/about_your_restaurant"
                className="rounded-md bg-[#61A9E5] px-4 py-2 text-sm font-semibold text-white"
              >
                Create Restaurant
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto border-t">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="bg-slate-50 text-slate-800">
                  <tr>
                    <th className="px-4 py-3 font-bold">Dish Image</th>
                    <th className="px-4 py-3 font-bold">Dish Name</th>
                    <th className="px-4 py-3 font-bold">Category</th>
                    <th className="px-4 py-3 font-bold">Price</th>
                    <th className="px-4 py-3 font-bold">Status</th>
                    <th className="px-4 py-3 font-bold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td className="px-4 py-10 text-center text-slate-500" colSpan={6}>
                        Loading menu...
                      </td>
                    </tr>
                  ) : items.length === 0 ? (
                    <tr>
                      <td className="px-4 py-10 text-center text-slate-500" colSpan={6}>
                        No menu items yet.
                      </td>
                    </tr>
                  ) : (
                    items.map((item) => (
                      <tr key={item.id} className="border-t">
                        <td className="px-4 py-3">
                          <img
                            className="h-14 w-16 rounded object-cover"
                            src={item.image_url || "/logo/rice.jpg"}
                            alt={item.name}
                          />
                        </td>
                        <td className="px-4 py-3 font-semibold text-black">
                          {item.name}
                        </td>
                        <td className="px-4 py-3 capitalize text-black">
                          {item.category}
                        </td>
                        <td className="px-4 py-3 text-black">
                          ${Number(item.price).toFixed(2)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                              item.is_available
                                ? "bg-green-100 text-green-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {item.is_available ? "Available" : "Unavailable"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600 transition-colors hover:bg-blue-100"
                              title="Edit"
                            >
                              <Pencil size={18} />
                            </button>
                            <button
                              type="button"
                              onClick={() => viewItem(item)}
                              className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100"
                              title="View"
                            >
                              <Eye size={18} />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteItem(item.id)}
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
          )}
        </div>
      </div>

      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <div className="w-full max-w-4xl rounded-2xl bg-[#F2FFFD] p-6 shadow-2xl">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-2xl font-bold text-slate-800">
                Update Product Information
              </h2>
              <button
                type="button"
                onClick={closeEditModal}
                className="rounded-md px-3 py-2 text-sm text-slate-600 hover:bg-slate-100"
              >
                Close
              </button>
            </div>

            <form className="grid grid-cols-1 gap-6 md:grid-cols-2" onSubmit={submitEdit}>
              <div>
                <label className="mb-2 block font-medium text-black">Food Name</label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(event) =>
                    setEditForm((current) => ({ ...current, name: event.target.value }))
                  }
                  className="w-full rounded-lg border px-4 py-3 text-black focus:outline-none focus:ring-2 focus:ring-sky-400"
                  placeholder="e.g classic cheeseburger..."
                />
              </div>

              <div>
                <label className="mb-2 block font-medium text-black">Category</label>
                <select
                  value={editForm.category}
                  onChange={(event) =>
                    setEditForm((current) => ({
                      ...current,
                      category: event.target.value as CategoryFilter,
                    }))
                  }
                  className="w-full rounded-lg border px-4 py-3 text-black focus:outline-none focus:ring-2 focus:ring-sky-400"
                >
                  <option value="food">Food</option>
                  <option value="drinks">Drinks</option>
                  <option value="dessert">Dessert</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block font-medium text-black">Description</label>
                <textarea
                  rows={4}
                  value={editForm.description}
                  onChange={(event) =>
                    setEditForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                  className="w-full rounded-lg border px-4 py-3 text-black focus:outline-none focus:ring-2 focus:ring-sky-400"
                  placeholder="e.g juicy beef patty with cheddar..."
                />
              </div>

              <div>
                <label className="mb-2 block font-medium text-black">Price (USD)</label>
                <div className="flex items-center rounded-lg border border-black px-4 py-3">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={editForm.price}
                    onChange={(event) =>
                      setEditForm((current) => ({
                        ...current,
                        price: event.target.value,
                      }))
                    }
                    className="w-full text-black focus:outline-none"
                    placeholder="...."
                  />
                  <span className="ml-2 text-gray-500">$</span>
                </div>

                <label className="mb-2 mt-5 block font-medium text-black">
                  Preparation Time (Minute)
                </label>
                <input
                  type="number"
                  min="0"
                  value={editForm.preparationTime}
                  onChange={(event) =>
                    setEditForm((current) => ({
                      ...current,
                      preparationTime: event.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-black px-4 py-3 text-black focus:outline-none focus:ring-2 focus:ring-sky-400"
                  placeholder="...."
                />
              </div>

              <div>
                <label className="mb-2 block font-medium text-black">Food Image</label>
                <div className="rounded-xl border-2 border-dashed p-4 text-gray-400 hover:border-sky-400">
                  <button
                    type="button"
                    onClick={() => editFileInputRef.current?.click()}
                    className="mb-3 flex h-32 w-full items-center justify-center overflow-hidden rounded-lg bg-white transition hover:bg-sky-50"
                  >
                    {editImagePreview || editForm.imageUrl ? (
                      <img
                        src={editImagePreview || editForm.imageUrl}
                        alt="Menu item preview"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Camera size={36} />
                    )}
                  </button>
                  <input
                    ref={editFileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleEditImageFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => editFileInputRef.current?.click()}
                    className="mb-3 flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-sky-300 bg-white text-sm font-semibold text-sky-600 hover:bg-sky-50"
                  >
                    <ImagePlus size={18} />
                    Choose Image
                  </button>
                  <input
                    type="url"
                    value={editForm.imageUrl}
                    onChange={(event) =>
                      setEditForm((current) => {
                        setEditImageFile(null);
                        setEditImagePreview("");
                        if (editFileInputRef.current) {
                          editFileInputRef.current.value = "";
                        }
                        return {
                          ...current,
                          imageUrl: event.target.value,
                        };
                      })
                    }
                    className="w-full rounded-lg border px-4 py-3 text-black focus:outline-none focus:ring-2 focus:ring-sky-400"
                    placeholder="Paste image URL"
                  />
                </div>
              </div>

              <div>
                <label className="mb-4 block font-medium text-black">Customs</label>

                <label className="mb-4 flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={editForm.isAvailable}
                    onChange={(event) =>
                      setEditForm((current) => ({
                        ...current,
                        isAvailable: event.target.checked,
                      }))
                    }
                  />
                  <span className="text-black">Available</span>
                </label>

                <label className="mb-4 flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={editForm.isVegetarian}
                    onChange={(event) =>
                      setEditForm((current) => ({
                        ...current,
                        isVegetarian: event.target.checked,
                      }))
                    }
                  />
                  <span className="text-black">Vegetarian</span>
                </label>

                <div className="flex gap-3">
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="flex h-10 w-40 items-center justify-center rounded-xl bg-[#61A9E5] font-bold text-white hover:bg-[#2e9be0] disabled:opacity-60"
                  >
                    {savingEdit ? "Saving..." : "Save"}
                  </button>
                  <button
                    type="button"
                    onClick={closeEditModal}
                    disabled={savingEdit}
                    className="flex h-10 w-40 items-center justify-center rounded-xl border border-slate-300 bg-white font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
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
