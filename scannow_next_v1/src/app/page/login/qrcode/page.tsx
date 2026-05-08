"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Download, Share } from "lucide-react";
import { toDataURL } from "qrcode";
import Navbar1 from "../../../components/Navbar1";
import Footer from "../../../components/Footer";
import {
  apiRequest,
  getStoredRestaurant,
  getStoredRestaurantId,
  ListResponse,
  Restaurant,
  storeRestaurant,
} from "@/lib/api";

export default function QRCodePage() {
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [menuUrl, setMenuUrl] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  const loadRestaurant = useCallback(async () => {
    setLoading(true);
    setMessage(null);

    try {
      let activeRestaurant = getStoredRestaurant();
      let restaurantId = activeRestaurant?.id ?? getStoredRestaurantId();

      if (!restaurantId) {
        const restaurants = await apiRequest<ListResponse<Restaurant>>(
          "/restaurants"
        );
        activeRestaurant = restaurants.data[0] ?? null;

        if (activeRestaurant) {
          restaurantId = activeRestaurant.id;
          storeRestaurant(activeRestaurant);
        }
      }

      if (!restaurantId) {
        setRestaurant(null);
        setMenuUrl("");
        setQrDataUrl("");
        return;
      }

      if (!activeRestaurant || activeRestaurant.id !== restaurantId) {
        const response = await apiRequest<{ data: Restaurant }>(
          `/restaurants/${restaurantId}`
        );
        activeRestaurant = response.data;
        storeRestaurant(activeRestaurant);
      }

      const nextMenuUrl = `${window.location.origin}/page/login?restaurant=${activeRestaurant.id}`;
      const nextQrDataUrl = await toDataURL(nextMenuUrl, {
        width: 320,
        margin: 2,
        color: {
          dark: "#0f172a",
          light: "#ffffff",
        },
      });

      setRestaurant(activeRestaurant);
      setMenuUrl(nextMenuUrl);
      setQrDataUrl(nextQrDataUrl);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not create QR code."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRestaurant();
  }, [loadRestaurant]);

  const shareQr = async () => {
    if (!menuUrl) {
      return;
    }

    try {
      if (navigator.share) {
        await navigator.share({
          title: restaurant?.name ?? "Scan Now Menu",
          text: "Open our digital menu.",
          url: menuUrl,
        });
      } else {
        await navigator.clipboard.writeText(menuUrl);
        setMessage("Menu link copied to clipboard.");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }

      setMessage(error instanceof Error ? error.message : "Could not share QR.");
    }
  };

  const saveQr = () => {
    if (!qrDataUrl) {
      return;
    }

    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = `${restaurant?.slug ?? "scan-now"}-qr.png`;
    link.click();
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#EFFFFF] font-sans">
      <Navbar1 />

      <main className="relative flex flex-1 flex-col items-center justify-center p-4">
        <div className="flex w-full max-w-4xl items-center justify-center gap-4 md:gap-16">
          <button
            type="button"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-[#38BDF8] text-white shadow-lg transition-colors hover:bg-[#0EA5E9]"
            aria-label="Previous QR style"
          >
            <ChevronLeft size={32} />
          </button>

          <div className="relative flex aspect-square w-full max-w-md flex-col items-center rounded-[30px] border border-gray-100 bg-white p-8 shadow-xl">
            <div className="absolute -right-8 -top-8 z-10 h-24 w-24">
              <div className="relative h-full w-full">
                <Image
                  src="/logo/romdoul.png"
                  alt="Flower Decoration"
                  fill
                  className="object-contain opacity-80"
                />
              </div>
            </div>
            <div className="absolute -bottom-8 -left-8 z-10 h-24 w-24">
              <div className="relative h-full w-full">
                <Image
                  src="/logo/romdoul.png"
                  alt="Flower Decoration"
                  fill
                  className="rotate-180 object-contain opacity-80"
                />
              </div>
            </div>

            <h2 className="mb-2 mt-2 text-3xl font-bold text-[#38BDF8]">
              Scan Now
            </h2>
            <p className="mb-4 min-h-5 text-center text-sm text-slate-500">
              {restaurant?.name ?? "Digital menu QR"}
            </p>

            <div className="relative flex h-64 w-64 items-center justify-center rounded-3xl border-4 border-gray-100 p-4">
              {loading ? (
                <span className="text-sm text-slate-500">Creating QR...</span>
              ) : qrDataUrl ? (
                <>
                  <img
                    src={qrDataUrl}
                    alt={`${restaurant?.name ?? "Restaurant"} menu QR code`}
                    className="h-full w-full object-contain"
                  />
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="rounded-full bg-white p-1 shadow-sm">
                      <Image
                        src="/logo/logo.png"
                        alt="Center Logo"
                        width={30}
                        height={30}
                        className="object-contain"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <div className="px-4 text-center text-sm text-slate-500">
                  Create a restaurant profile before generating a QR code.
                </div>
              )}
            </div>

            {message && (
              <p className="mt-4 text-center text-sm text-slate-600">
                {message}
              </p>
            )}
          </div>

          <button
            type="button"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-[#38BDF8] text-white shadow-lg transition-colors hover:bg-[#0EA5E9]"
            aria-label="Next QR style"
          >
            <ChevronRight size={32} />
          </button>
        </div>

        <div className="mt-12 flex flex-wrap justify-center gap-4">
          {menuUrl ? (
            <Link
              href={menuUrl}
              className="flex items-center gap-2 rounded-xl bg-white px-8 py-3 text-lg font-bold text-[#38BDF8] shadow-lg transition-colors hover:bg-sky-50"
            >
              Open Menu
            </Link>
          ) : (
            <Link
              href="/page/about_your_restaurant"
              className="flex items-center gap-2 rounded-xl bg-white px-8 py-3 text-lg font-bold text-[#38BDF8] shadow-lg transition-colors hover:bg-sky-50"
            >
              Create Restaurant
            </Link>
          )}
          <button
            type="button"
            onClick={shareQr}
            disabled={!menuUrl}
            className="flex items-center gap-2 rounded-xl bg-[#38BDF8] px-10 py-3 text-lg font-bold text-white shadow-lg transition-colors hover:bg-[#0EA5E9] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Share <Share size={24} />
          </button>

          <button
            type="button"
            onClick={saveQr}
            disabled={!qrDataUrl}
            className="flex items-center gap-2 rounded-xl bg-[#38BDF8] px-10 py-3 text-lg font-bold text-white shadow-lg transition-colors hover:bg-[#0EA5E9] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Save <Download size={24} />
          </button>
        </div>
      </main>

      <Footer />
    </div>
  );
}
