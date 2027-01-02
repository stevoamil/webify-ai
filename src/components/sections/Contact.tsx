"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { Accent, Arrow, MagneticLink, SectionHeading } from "@/components/ui/primitives";
import { formEndpointFor, whatsappLink, type PublicContact } from "@/lib/site";
import { AI_CALL_CONSENT } from "@/lib/aiCallConsent";
import { TIME_FIELD, TRAP_FIELD, looksLikeBot } from "@/lib/botGuard";

const NEEDS = ["A new website", "AI integration", "A booking system", "An online store", "A redesign", "Not sure yet"];
const BUDGETS = ["< $2,000", "$2,000 – $5,000", "$5,000 – $10,000", "$10,000+", "Not sure yet"];

export default function Contact({ contact }: { contact: PublicContact }) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [wantsCall, setWantsCall] = useState(false);
  const formEndpoint = formEndpointFor(contact.email);
  // When the form appeared, for the bot check's minimum fill time.
  const shownAt = useRef(0);
  useEffect(() => {
    shownAt.current = Date.now();
  }, []);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStatus("sending");

    const form = e.currentTarget;
    const { [TRAP_FIELD]: trap, ...data } = Object.fromEntries(new FormData(form).entries());
    const check = { [TRAP_FIELD]: trap, [TIME_FIELD]: Date.now() - shownAt.current };

    // Likely a bot: show the normal thank-you but send nothing anywhere.
    if (looksLikeBot(check)) {
      setStatus("sent");
      form.reset();
      return;
    }

    // The FormSubmit email copy still goes out as before, in the background.
    const relayed = fetch(formEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        ...data,
        _subject: `New project brief — ${data.business || data.name}`,
        _template: "table",
        _captcha: "false",
      }),
    })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        // FormSubmit returns HTTP 200 even before the destination inbox has clicked its
        // one-time activation link — the payload's own `success` field is the real signal.
        return res.ok && body?.success === "true";
      })
      .catch(() => false);

    // The thank-you follows the site's own lead endpoint, which saves the lead to the
    // dashboard and emails the lead alert. FormSubmit only decides it if that fails.
    let saved = false;
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, ...check }),
      });
      saved = res.ok;
    } catch (err) {
      console.error("Failed to save lead", err);
    }

    if (saved || (await relayed)) {
      setStatus("sent");
      form.reset();
      setWantsCall(false);
    } else {
      setStatus("error");
    }
  };

  return (
    <section id="contact" aria-labelledby="contact-title" className="light relative overflow-hidden bg-ink px-5 py-28 md:px-10 md:py-40">
      <div className="pointer-events-none absolute left-1/2 top-0 h-[600px] w-[900px] -translate-x-1/2 rounded-full bg-ice/[0.06] blur-[160px]" />
      <div className="relative mx-auto max-w-5xl">
        <SectionHeading
          id="contact-title"
          eyebrow="Contact"
          align="center"
          title={["Get a free AI call", <Accent key="e">about your website.</Accent>]}
          lead="Tell us about your business — we’ll come back with a clear plan, not a sales pitch."
        />

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <MagneticLink href={whatsappLink(contact.whatsapp)} target="_blank" rel="noopener noreferrer" variant="ghost">
            Chat on WhatsApp
          </MagneticLink>
          <MagneticLink href={`mailto:${contact.email}`} variant="ghost">
            Email us
          </MagneticLink>
        </div>

        <div className="relative mt-12 rounded-3xl glass-strong p-6 md:p-12">
          <AnimatePresence mode="wait">
            {status === "sent" ? (
              <motion.div
                key="sent"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center py-16 text-center"
              >
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 220, damping: 14, delay: 0.1 }}
                  className="mb-6 grid h-20 w-20 place-items-center rounded-full border border-signal/40 bg-signal/10"
                >
                  <svg viewBox="0 0 24 24" className="h-9 w-9 fill-none stroke-signal [stroke-width:1.8]">
                    <motion.path
                      d="M5 13l4 4L19 7"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.6, delay: 0.3 }}
                    />
                  </svg>
                </motion.div>
                <h3 className="mb-2 font-serif text-2xl italic">Your brief is in.</h3>
                <p className="max-w-sm text-sm text-muted">
                  We’ll reply within one business day with a plan tailored to your project.
                </p>
              </motion.div>
            ) : (
              <motion.form key="form" exit={{ opacity: 0 }} onSubmit={onSubmit} className="grid gap-5 sm:grid-cols-2">
                <TrapField />
                <Field label="Full name" name="name" required />
                <Field label="Business" name="business" required />
                <Field label="Email address" name="email" type="email" required />
                <Field label="Phone number" name="phone" type="tel" required={wantsCall} />
                <div className="sm:col-span-2">
                  <Label htmlFor="business_desc">What does your business do?</Label>
                  <textarea id="business_desc" name="business_desc" rows={2} className={inputClass} />
                </div>
                <Select label="What do you need?" name="need" options={NEEDS} />
                <Select label="Budget range" name="budget" options={BUDGETS} />
                <div className="sm:col-span-2">
                  <Label htmlFor="requirements">Additional requirements</Label>
                  <textarea id="requirements" name="requirements" rows={4} className={inputClass} placeholder="Anything else we should know?" />
                </div>
                <label className="flex cursor-pointer items-start gap-3 text-sm leading-6 text-muted sm:col-span-2">
                  <input
                    type="checkbox"
                    name="ai_call_consent"
                    value={AI_CALL_CONSENT}
                    checked={wantsCall}
                    onChange={(e) => setWantsCall(e.target.checked)}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-[#f0579e]"
                  />
                  <span>{AI_CALL_CONSENT}</span>
                </label>
                {status === "error" && (
                  <p className="text-sm text-amber-300 sm:col-span-2">
                    Something went wrong sending that. Please try again, or email us directly at{" "}
                    <a href={`mailto:${contact.email}`} className="underline">
                      {contact.email}
                    </a>
                    .
                  </p>
                )}
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={status === "sending"}
                    className="group inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-white to-[#cfd8e2] px-6 text-sm font-medium text-[#05070a] shadow-[0_0_0_1px_rgba(255,255,255,.4),0_18px_50px_-12px_rgba(240,87,158,.45)] transition-shadow disabled:opacity-60 sm:w-auto"
                  >
                    {status === "sending" ? "Sending…" : "Start My Project"}
                    {status !== "sending" && <Arrow />}
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

const inputClass =
  "w-full rounded-xl border border-line bg-white/[0.03] px-4 py-3 text-sm text-text placeholder:text-dim outline-none transition-colors focus:border-ice/50 focus:bg-white/[0.05]";

function Label({ htmlFor, children }: { htmlFor?: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-2 block text-xs font-medium tracking-[0.02em] text-muted">
      {children}
    </label>
  );
}

/** Hidden from people (off-screen, skipped by keyboard and screen readers); bots fill it. */
function TrapField() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute -left-[9999px] top-0 h-px w-px overflow-hidden">
      <label htmlFor={TRAP_FIELD}>Leave this field empty</label>
      <input id={TRAP_FIELD} name={TRAP_FIELD} type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
    </div>
  );
}

function Field({ label, name, type = "text", required }: { label: string; name: string; type?: string; required?: boolean }) {
  return (
    <div>
      <Label htmlFor={name}>{label}</Label>
      <input id={name} name={name} type={type} required={required} className={inputClass} />
    </div>
  );
}

function Select({ label, name, options }: { label: string; name: string; options: string[] }) {
  return (
    <div>
      <Label htmlFor={name}>{label}</Label>
      <select id={name} name={name} defaultValue="" className={inputClass}>
        <option value="" disabled>
          Select…
        </option>
        {options.map((o) => (
          <option key={o} value={o} className="bg-panel">
            {o}
          </option>
        ))}
      </select>
    </div>
  );
}
