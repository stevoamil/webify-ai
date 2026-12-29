"use client";

import { useEffect, useRef, useState } from "react";
import { TIME_FIELD, TRAP_FIELD, looksLikeBot } from "@/lib/botGuard";

export default function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  // When the box appeared, for the bot check's minimum fill time.
  const shownAt = useRef(0);
  useEffect(() => {
    shownAt.current = Date.now();
  }, []);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trap = new FormData(e.currentTarget).get(TRAP_FIELD);
    const check = { [TRAP_FIELD]: typeof trap === "string" ? trap : "", [TIME_FIELD]: Date.now() - shownAt.current };

    // Likely a bot: show the normal thank-you but save nothing.
    if (looksLikeBot(check)) {
      setStatus("sent");
      setEmail("");
      return;
    }

    setStatus("sending");
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, ...check }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? "Failed to subscribe.");
      setStatus("sent");
      setEmail("");
    } catch {
      setStatus("error");
    }
  };

  if (status === "sent") {
    return <p className="text-sm text-signal">You’re subscribed — thanks!</p>;
  }

  return (
    <form onSubmit={onSubmit} className="relative space-y-3">
      {/* Hidden from people (off-screen, skipped by keyboard and screen readers); bots fill it. */}
      <div aria-hidden="true" className="pointer-events-none absolute -left-[9999px] top-0 h-px w-px overflow-hidden">
        <label htmlFor="newsletter-hp">Leave this field empty</label>
        <input id="newsletter-hp" name={TRAP_FIELD} type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>
      <input
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Enter your email"
        className="w-full rounded-xl border border-line bg-white/[0.03] px-4 py-2.5 text-sm text-text placeholder:text-dim outline-none transition-colors focus:border-ice/50"
      />
      <button
        type="submit"
        disabled={status === "sending"}
        className="w-full rounded-full bg-gradient-to-b from-white to-[#cfd8e2] px-4 py-2.5 text-sm font-medium text-[#05070a] transition-opacity disabled:opacity-60"
      >
        {status === "sending" ? "Subscribing…" : "Subscribe"}
      </button>
      {status === "error" && <p className="text-xs text-amber-400">Something went wrong. Please try again.</p>}
    </form>
  );
}
