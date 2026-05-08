"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Footer from "@/app/components/Footer";
import Navbar1 from "@/app/components/Navbar1";
import { apiRequest } from "@/lib/api";

const VerifyEmailPage: React.FC = () => {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [codeVerified, setCodeVerified] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sendCode = async () => {
    if (!email.trim()) {
      setError("Email is required.");
      return;
    }

    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const response = await apiRequest<{ message: string }>("/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });

      setCodeSent(true);
      setCodeVerified(false);
      setMessage(response.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send code.");
    } finally {
      setLoading(false);
    }
  };

  const verifyCode = async () => {
    if (!code.trim()) {
      setError("Verification code is required.");
      return;
    }

    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const response = await apiRequest<{ message: string }>("/verify-password-reset-code", {
        method: "POST",
        body: JSON.stringify({ email, code }),
      });

      setCodeVerified(true);
      setMessage(response.message);
    } catch (err) {
      setCodeVerified(false);
      setError(err instanceof Error ? err.message : "Could not verify code.");
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!codeVerified) {
      setError("Please verify your code first.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const response = await apiRequest<{ message: string }>("/reset-password", {
        method: "POST",
        body: JSON.stringify({
          email,
          code,
          password,
          password_confirmation: confirmPassword,
        }),
      });

      setMessage(response.message);
      window.setTimeout(() => {
        router.push("/auth/login");
      }, 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#EFFFFF] flex flex-col font-sans relative">
      <Navbar1 />

      <div className="flex-1 flex items-center justify-center px-4 relative">
        <div className="w-full max-w-md mx-auto">
          <div className="relative z-10 bg-white w-full rounded-lg shadow-md p-8 border border-gray-300">
            <h2 className="text-lg font-semibold text-gray-900 mb-2 text-center">
              Forgot Password
            </h2>
            <p className="text-sm text-gray-600 mb-6 text-center">
              Send a 6-digit code to your email, verify it, then set a new password.
            </p>

            {error && (
              <div className="mb-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}
            {message && (
              <div className="mb-4 rounded-lg border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-700">
                {message}
              </div>
            )}

            <form onSubmit={resetPassword} className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium text-black">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Enter your account email"
                  required
                  className="w-full text-black border border-gray-300 rounded-lg py-3 px-4 focus:outline-none focus:ring-2 focus:ring-[#38B6FF] focus:border-transparent"
                />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={sendCode}
                className="w-full rounded-lg border border-[#38B6FF] py-3 text-sm font-semibold text-[#38B6FF] hover:bg-[#38B6FF]/10 disabled:opacity-50"
              >
                {loading && !codeSent ? "Sending..." : codeSent ? "Resend Code" : "Send Code"}
              </button>

              {codeSent && (
                <>
                  <div>
                    <label className="mb-2 block text-sm font-medium text-black">
                      Verification Code
                    </label>
                    <input
                      type="text"
                      value={code}
                      onChange={(event) =>
                        setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                      }
                      placeholder="Enter 6-digit code"
                      className="w-full text-black border border-gray-300 rounded-lg py-3 px-4 text-center tracking-[0.3em] focus:outline-none focus:ring-2 focus:ring-[#38B6FF] focus:border-transparent"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={verifyCode}
                    className="w-full rounded-lg bg-[#38B6FF] py-3 text-sm font-semibold text-white hover:brightness-95 disabled:opacity-50"
                  >
                    {loading ? "Verifying..." : codeVerified ? "Code Verified" : "Verify Code"}
                  </button>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-black">
                      New Password
                    </label>
                    <input
                      type="password"
                      minLength={6}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="Enter new password"
                      required
                      className="w-full text-black border border-gray-300 rounded-lg py-3 px-4 focus:outline-none focus:ring-2 focus:ring-[#38B6FF] focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-medium text-black">
                      Confirm New Password
                    </label>
                    <input
                      type="password"
                      minLength={6}
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      placeholder="Confirm new password"
                      required
                      className="w-full text-black border border-gray-300 rounded-lg py-3 px-4 focus:outline-none focus:ring-2 focus:ring-[#38B6FF] focus:border-transparent"
                    />
                  </div>
                </>
              )}

              <div className="flex items-center justify-between pt-2">
                <Link href="/auth/login" className="text-sm text-gray-600 hover:text-gray-800">
                  Cancel
                </Link>
                <button
                  type="submit"
                  disabled={loading || !codeSent}
                  className="rounded-md bg-[#38B6FF] px-6 py-2 text-white font-medium shadow hover:brightness-95 transition disabled:opacity-50"
                >
                  {loading ? "Saving..." : "Reset Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default VerifyEmailPage;
