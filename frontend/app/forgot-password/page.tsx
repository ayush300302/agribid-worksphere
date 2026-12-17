"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Leaf, Loader2, Mail } from "lucide-react";
import { toast } from "sonner";

import { extractApiErrorMessage } from "@/components/tickets/ticket-badges";
import { apiClient } from "@/lib/api/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedMessage, setSubmittedMessage] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiClient.post<{ message: string }>(
        "/auth/forgot-password",
        { email: email.trim() },
      );
      setSubmittedMessage(res.data.message);
      toast.success("Check your email (or backend console in dev) for the reset link.");
    } catch (err) {
      toast.error(extractApiErrorMessage(err, "Failed to request reset link."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAFCFA] p-4">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#14532D] text-[#A3E635]">
            <Leaf size={22} />
          </div>
          <div>
            <h1 className="text-lg font-bold text-gray-900">Forgot Password</h1>
            <p className="text-xs text-gray-500">AgriBid WorkSphere</p>
          </div>
        </div>

        {submittedMessage ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-xs text-green-800">
              {submittedMessage}
            </div>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14532D] hover:underline"
            >
              <ArrowLeft size={14} />
              Back to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <p className="text-xs text-gray-600">
              Enter your workspace email and we will send you a 15-minute password reset link.
            </p>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-gray-700">
                Email Address
              </label>
              <div className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 focus-within:border-[#14532D]">
                <Mail size={15} className="text-gray-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@agribid.com"
                  className="w-full bg-transparent text-sm text-gray-800 outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#14532D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
            >
              {submitting && <Loader2 size={15} className="animate-spin" />}
              Send Reset Link
            </button>

            <div className="pt-2 text-center">
              <Link
                href="/login"
                className="inline-flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-[#14532D]"
              >
                <ArrowLeft size={13} />
                Back to Sign In
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
