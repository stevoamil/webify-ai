import { NextResponse, after } from "next/server";
import { z } from "zod";
import { createLead } from "@/lib/store/leads";
import { getSettings } from "@/lib/store/settings";
import { notifyNewLead } from "@/lib/email";
import { looksLikeBot } from "@/lib/botGuard";
import { AI_CALL_CONSENT } from "@/lib/aiCallConsent";
import type { Lead } from "@/lib/types";

const schema = z.object({
  name: z.string().min(1).max(200),
  business: z.string().min(1).max(200),
  email: z.string().email(),
  phone: z.string().max(50).optional().default(""),
  business_desc: z.string().max(2000).optional().default(""),
  need: z.string().max(200).optional().default(""),
  budget: z.string().max(200).optional().default(""),
  requirements: z.string().max(2000).optional().default(""),
  // Counts only if it is the exact text shown next to the box.
  ai_call_consent: z
    .string()
    .optional()
    .transform((v) => (v === AI_CALL_CONSENT ? v : "")),
});

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (looksLikeBot(body)) {
    // Answer like a normal success so bots don't adapt; nothing is saved or emailed.
    console.warn("Bot check: ignored a project form entry");
    return NextResponse.json({ ok: true });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  // Storage trouble must never cost us the enquiry: if saving fails we still email it.
  let lead: Lead;
  try {
    lead = await createLead({ ...parsed.data, source: "Website form" });
  } catch (err) {
    console.error("Failed to save lead", err);
    lead = { ...parsed.data, source: "Website form", id: crypto.randomUUID(), status: "new", createdAt: new Date().toISOString() };
  }

  // No automatic reply to the address typed in the form: bots put strangers'
  // addresses there, and those strangers report the reply as spam.
  after(async () => {
    const settings = await getSettings();
    await notifyNewLead(lead, settings.email);
  });

  return NextResponse.json({ ok: true, id: lead.id });
}
