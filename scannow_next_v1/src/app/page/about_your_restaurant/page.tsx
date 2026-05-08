"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, ImagePlus } from "lucide-react";
import Navbar1 from "../../components/Navbar1";
import Footer from "../../components/Footer";
import {
  apiRequest,
  getStoredRestaurant,
  getStoredUser,
  ItemResponse,
  resolveAssetUrl,
  Restaurant,
  storeRestaurant,
} from "@/lib/api";

export default function AboutYourRestaurant() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [locationLink, setLocationLink] = useState("");
  const [phone, setPhone] = useState("");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState("");
  const [restaurantId, setRestaurantId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const storedRestaurant = getStoredRestaurant();

    if (!storedRestaurant) {
      return;
    }

    setRestaurantId(storedRestaurant.id);
    setName(storedRestaurant.name ?? "");
    setDescription(storedRestaurant.description ?? "");
    
    // Split address back into location and link
    const addressParts = (storedRestaurant.address ?? "").split("\n");
    setAddress(addressParts[0] ?? "");
    setLocationLink(addressParts[1] ?? "");
    
    setPhone(storedRestaurant.phone ?? "");
    setLogoPreview(resolveAssetUrl(storedRestaurant.logo_url) ?? "");
  }, []);

  const handleLogoFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      event.target.value = "";
      return;
    }

    setError(null);
    setLogoFile(file);

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setLogoPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const user = getStoredUser();
      const fullAddress = [address, locationLink].filter(Boolean).join("\n");
      const useMultipart = Boolean(logoFile);

      const response = useMultipart
        ? await (() => {
            const formData = new FormData();
            // Append _method FIRST for Laravel
            if (restaurantId) {
              formData.append("_method", "PATCH");
            }
            
            if (user?.id) formData.append("user_id", String(user.id));
            formData.append("name", name);
            formData.append("description", description || "");
            formData.append("address", fullAddress || "");
            formData.append("phone", phone || "");
            if (user?.email) formData.append("email", user.email);
            
            if (logoFile) {
              formData.append("logo", logoFile);
            }

            return apiRequest<ItemResponse<Restaurant>>(
              restaurantId ? `/restaurants/${restaurantId}` : "/restaurants",
              {
                method: "POST",
                body: formData,
              }
            );
          })()
        : await apiRequest<ItemResponse<Restaurant>>(
            restaurantId ? `/restaurants/${restaurantId}` : "/restaurants",
            {
              method: restaurantId ? "PATCH" : "POST",
              body: JSON.stringify({
                user_id: user?.id ?? null,
                name,
                description: description || null,
                address: fullAddress || null,
                phone: phone || null,
                email: user?.email ?? null,
              }),
            },
          );

      storeRestaurant(response.data);
      router.push("/dashboard");
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Could not save restaurant.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#EFFFFF] ">
      <Navbar1 />
      <div className="relative z-10 flex flex-col items-center justify-center mt-1 min-h-screen">
        <div className="w-full max-w-md bg-[#EFFFFF] rounded-lg shadow-[0_0_50px_-12px_rgba(0,0,0,0.25)] p-8 -translate-y-12">
          <h2 className="text-md font-bold font-sans text-center text-black mb-5 mb-[-100] mt-[-30]">
            About Your Restaurant
          </h2>

          <div className="flex flex-col items-center mb-8">
            <div className="relative group">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-32 h-32 overflow-hidden rounded-full bg-sky-100 border-4 border-white shadow-md flex items-center justify-center transition-all hover:bg-sky-200"
                title="Upload restaurant photo"
              >
                {logoPreview ? (
                  <img
                    src={logoPreview}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center text-sky-500">
                    <Camera size={40} />
                  </div>
                )}
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute bottom-1 right-1 bg-sky-500 text-white p-2 rounded-full shadow-lg hover:bg-sky-600 transition-colors"
              >
                <ImagePlus size={16} />
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleLogoFileChange}
              className="hidden"
            />
          </div>

          {error && (
            <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <form className="space-y-5" onSubmit={handleSubmit}>
            <div>
              <label
                htmlFor="restaurant-name"
                className="block text-sm font-sans font-light text-black mb-1"
              >
                Place name:
              </label>
              <input
                type="text"
                id="restaurant-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Value"
                required
                className="w-full px-4 py-3 border h-10 text-black border-gray-300 rounded-md focus:outline-none bg-white
                focus:ring-2 focus:ring-[#38B6FF] focus:border-transparent placeholder-gray-300 font-sans placeholder-opacity-100"
              />
            </div>

            <div>
              <label
                htmlFor="restaurant-description"
                className="block text-sm font-sans font-light text-black mb-1"
              >
                Description (optional):
              </label>
              <input
                type="text"
                id="restaurant-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Value"
                className="w-full px-4 py-3 border h-10 text-black border-gray-300 rounded-md focus:outline-none bg-white
                focus:ring-2 focus:ring-[#38B6FF] focus:border-transparent placeholder-gray-300 font-sans placeholder-opacity-100"
              />
            </div>

            <div>
              <label
                htmlFor="restaurant-location"
                className="block text-sm font-sans font-light text-black mb-1"
              >
                Location name:
              </label>
              <input
                type="text"
                id="restaurant-location"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                placeholder="Value"
                className="w-full px-4 py-3 border h-10 text-black border-gray-300 rounded-md focus:outline-none bg-white
                focus:ring-2 focus:ring-[#38B6FF] focus:border-transparent placeholder-gray-300 font-sans placeholder-opacity-100"
              />
            </div>

            <div>
              <label
                htmlFor="restaurant-location-link"
                className="block text-sm font-sans font-light text-black mb-1"
              >
                Location Link (optional):
              </label>
              <input
                type="url"
                id="restaurant-location-link"
                value={locationLink}
                onChange={(event) => setLocationLink(event.target.value)}
                placeholder="Value"
                className="w-full px-4 py-3 border h-10 text-black border-gray-300 rounded-md focus:outline-none bg-white
                focus:ring-2 focus:ring-[#38B6FF] focus:border-transparent placeholder-gray-300 font-sans placeholder-opacity-100"
              />
            </div>

            <div>
              <label
                htmlFor="restaurant-phone"
                className="block text-sm font-sans font-light text-black mb-1"
              >
                Phone Number:
              </label>
              <input
                type="tel"
                id="restaurant-phone"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="Value"
                className="w-full px-4 py-3 border h-10 text-black border-gray-300 rounded-md focus:outline-none bg-white
                focus:ring-2 focus:ring-[#38B6FF] focus:border-transparent placeholder-gray-300 font-sans placeholder-opacity-100"
              />
            </div>

            <div className="flex items-center justify-center">
              <button
                type="submit"
                disabled={loading}
                className="flex items-center justify-center w-80 h-10 py-4 px-6 bg-[#38B6FF] mt-2
                text-white font-bold rounded-lg shadow-md hover:brightness-95 transition disabled:opacity-60"
              >
                {loading ? "Saving..." : restaurantId ? "Update" : "Create"}
              </button>
            </div>
          </form>
        </div>
      </div>
      <Footer />
    </div>
  );
}
