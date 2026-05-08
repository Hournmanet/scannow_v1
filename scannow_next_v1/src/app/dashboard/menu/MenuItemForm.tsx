"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, Clock, IceCream, ImagePlus, Utensils, Wine } from "lucide-react";
import { useRef, useState } from "react";
import {
  apiRequest,
  getStoredRestaurantId,
  ItemResponse,
  MenuItem,
} from "@/lib/api";

type MenuCategory = "food" | "drinks" | "dessert";

type MenuItemFormProps = {
  category: MenuCategory;
  title: string;
  nameLabel: string;
};

const categoryLinks = [
  { category: "food" as const, href: "/dashboard/menu/food", icon: <Utensils /> },
  { category: "drinks" as const, href: "/dashboard/menu/drinks", icon: <Wine /> },
  { category: "dessert" as const, href: "/dashboard/menu/desert", icon: <IceCream /> },
];

export default function MenuItemForm({
  category,
  title,
  nameLabel,
}: MenuItemFormProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [preparationTime, setPreparationTime] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");
  const [available, setAvailable] = useState(true);
  const [vegetarian, setVegetarian] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      event.target.value = "";
      return;
    }

    setImageFile(file);
    setImageUrl("");

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImagePreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleImageUrlChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setImageUrl(event.target.value);
    setImageFile(null);
    setImagePreview("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const restaurantId = getStoredRestaurantId();

      if (!restaurantId) {
        throw new Error("Please create your restaurant profile before adding menu items.");
      }

      const formData = new FormData();
      formData.append("name", name);
      formData.append("category", category);
      formData.append("price", price);
      formData.append("is_available", available ? "1" : "0");
      formData.append("is_vegetarian", vegetarian ? "1" : "0");

      if (description) {
        formData.append("description", description);
      }

      if (preparationTime) {
        formData.append("preparation_time_minutes", preparationTime);
      }

      if (imageFile) {
        formData.append("image", imageFile);
      } else if (imageUrl) {
        formData.append("image_url", imageUrl);
      }

      await apiRequest<ItemResponse<MenuItem>>(
        `/restaurants/${restaurantId}/menu-items`,
        {
          method: "POST",
          body: formData,
        }
      );

      router.push("/dashboard/menu");
      router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save menu item.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#EFFFFF]">
      <div className="flex h-20 items-center justify-center border-b-2 border-slate-200 bg-[#EFFFFF] text-center shadow-xl">
        <h1 className="text-3xl font-semibold text-sky-500">{title}</h1>
      </div>

      <div className="flex justify-center bg-[#F2FFFD] py-10">
        <div className="w-full max-w-4xl px-6">
          {error && (
            <div className="mb-6 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}{" "}
              <Link className="font-semibold underline" href="/page/about_your_restaurant">
                Create restaurant
              </Link>
            </div>
          )}

          <form
            className="grid grid-cols-1 gap-8 md:grid-cols-2"
            onSubmit={handleSubmit}
          >
            <div>
              <label className="mb-2 block font-medium text-black">
                {nameLabel}
              </label>
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g classic cheeseburger..."
                required
                className="w-full rounded-lg border px-4 py-3 text-black focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
            </div>

            <div>
              <label className="mb-2 block font-medium text-black">
                Category
              </label>
              <div className="flex gap-4">
                {categoryLinks.map((item) =>
                  item.category === category ? (
                    <CategoryIcon key={item.category} icon={item.icon} active />
                  ) : (
                    <Link key={item.category} href={item.href}>
                      <CategoryIcon icon={item.icon} />
                    </Link>
                  )
                )}
              </div>
            </div>

            <div>
              <label className="mb-2 block font-medium text-black">
                Description
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="e.g juicy beef patty with cheddar..."
                className="w-full rounded-lg border px-4 py-3 text-black focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
            </div>

            <div>
              <label className="mb-2 block font-medium text-black">
                Price (USD)
              </label>
              <div className="flex items-center rounded-lg border border-black px-4 py-3">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={price}
                  onChange={(event) => setPrice(event.target.value)}
                  placeholder="...."
                  required
                  className="w-full text-black focus:outline-none"
                />
                <span className="ml-2 text-gray-500">$</span>
              </div>

              <label className="mb-2 mt-5 block font-medium text-black">
                Preparation Time (Minute)
              </label>
              <div className="flex items-center rounded-lg border border-black px-4 py-3">
                <input
                  type="number"
                  min="0"
                  value={preparationTime}
                  onChange={(event) => setPreparationTime(event.target.value)}
                  placeholder="...."
                  className="w-full text-black focus:outline-none"
                />
                <Clock className="ml-2 text-gray-500" size={18} />
              </div>
            </div>

            <div>
              <label className="mb-2 block font-medium text-black">
                Food Image
              </label>
              <div className="rounded-xl border-2 border-dashed p-4 text-gray-400 hover:border-sky-400">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mb-3 flex h-32 w-full items-center justify-center overflow-hidden rounded-lg bg-white transition hover:bg-sky-50"
                >
                  {imagePreview || imageUrl ? (
                    <img
                      src={imagePreview || imageUrl}
                      alt="Menu item preview"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Camera size={36} />
                  )}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mb-3 flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-sky-300 bg-white text-sm font-semibold text-sky-600 hover:bg-sky-50"
                >
                  <ImagePlus size={18} />
                  Choose Image
                </button>
                <input
                  type="url"
                  value={imageUrl}
                  onChange={handleImageUrlChange}
                  placeholder="Paste image URL"
                  className="w-full rounded-lg border px-3 py-2 text-sm text-black focus:outline-none focus:ring-2 focus:ring-sky-400"
                />
              </div>
            </div>

            <div>
              <label className="mb-4 block font-medium text-black">
                Customs
              </label>

              <label className="mb-4 flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={available}
                  onChange={(event) => setAvailable(event.target.checked)}
                />
                <span className="text-black">Available</span>
              </label>

              <label className="mb-4 flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={vegetarian}
                  onChange={(event) => setVegetarian(event.target.checked)}
                />
                <span className="text-black">Vegetarian</span>
              </label>

              <div className="flex gap-3">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex h-10 w-40 items-center justify-center rounded-xl bg-[#61A9E5] font-bold text-white hover:bg-[#2e9be0] disabled:opacity-60"
                >
                  {loading ? "Saving..." : "Save"}
                </button>
                <Link
                  href="/dashboard/menu"
                  className="flex h-10 w-40 items-center justify-center rounded-xl border border-slate-300 bg-white font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </Link>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

function CategoryIcon({
  icon,
  active = false,
}: {
  icon: React.ReactNode;
  active?: boolean;
}) {
  return (
    <div
      className={`flex h-16 w-16 cursor-pointer items-center justify-center rounded-full border transition ${
        active
          ? "border-sky-400 bg-white text-sky-500 shadow"
          : "border-gray-300 text-gray-400"
      }`}
    >
      {icon}
    </div>
  );
}
