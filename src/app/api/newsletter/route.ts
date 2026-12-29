import { NextResponse, after } from "next/server";
import { z } from "zod";
import { addSubscriber } from "@/lib/store/subscribers";
import { syncNewsletterContact } from "@/lib/email";
import { looksLikeBot } from "@/lib/botGuard";

const schema = z.object({ email: z.string().email() });

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (looksLikeBot(body)) {
    // Answer like a normal success so bots don't adapt; nothing is saved.
    console.warn("Bot check: ignored a newsletter signup");
    return NextResponse.json({ ok: true });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });

  try {
    await addSubscriber(parsed.data.email);
    after(() => syncNewsletterContact(parsed.data.email));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Failed to save subscriber", err);
    return NextResponse.json({ error: "Failed to subscribe." }, { status: 500 });
  }
}
