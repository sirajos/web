// Emails hello@sirajos.com about each new early-access request.
//
// A database trigger calls this (through pg_net) after every insert into
// public.early_access_requests. It takes no input and trusts nothing from the
// caller: it claims the requests that haven't been emailed yet, sends one email
// per request through Resend, and releases any that failed so the next call
// retries them. So a call from anyone can only send notifications already due.
//
// Secrets (Supabase dashboard > Edge Functions > Secrets):
//   RESEND_API_KEY  required; until it's set, requests wait and nothing is sent
//   NOTIFY_TO       optional, default hello@sirajos.com
//   NOTIFY_FROM     optional, default "SirajOS <notifications@sirajos.com>"
//                   (the domain must be verified in Resend)
import { createClient } from "npm:@supabase/supabase-js@2";

type EarlyAccessRequest = {
  id: string;
  created_at: string;
  name: string;
  email: string;
  academy: string;
  institution_type: string;
  student_count: string | null;
};

// New-style secret key; the legacy service_role key is only a fallback.
function secretKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    if (keys.default) return keys.default;
  } catch {
    // fall through to the legacy key
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

const db = createClient(Deno.env.get("SUPABASE_URL")!, secretKey(), {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Read per call, so a secret added or changed later works without redeploying.
// A key pasted into the dashboard can pick up spaces or quotes: drop them.
function resendKey(): string {
  const raw = (Deno.env.get("RESEND_API_KEY") ?? "").trim();
  return raw.replace(/^(["'])(.*)\1$/, "$2").trim();
}

const oneLine = (s: string) => s.replace(/[\r\n\t]+/g, " ").trim();
const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);

function email(r: EarlyAccessRequest, from: string, to: string) {
  const raw: [string, string][] = [
    ["Name", r.name],
    ["Email", r.email],
    ["Academy", r.academy],
    ["Type", r.institution_type],
    ["Students", r.student_count ?? "Not given"],
    ["Received", new Date(r.created_at).toUTCString()],
  ];
  const fields = raw.map(([label, value]): [string, string] => [label, oneLine(value)]);
  const name = oneLine(r.name);

  const text = "New early-access request on sirajos.com\n\n" +
    fields.map(([label, value]) => `${label}: ${value}`).join("\n") +
    `\n\nReply to this email to answer ${name} directly.\n`;

  const font = "font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif";
  const html = `<div style="${font};font-size:14px;color:#14152B">` +
    `<p style="margin:0 0 12px">New early-access request on sirajos.com</p>` +
    `<table cellpadding="0" cellspacing="0" style="border-collapse:collapse">` +
    fields.map(([label, value]) =>
      `<tr><td style="padding:4px 16px 4px 0;color:#5b5d78">${label}</td>` +
      `<td style="padding:4px 0"><strong>${escapeHtml(value)}</strong></td></tr>`
    ).join("") +
    `</table>` +
    `<p style="margin:16px 0 0;color:#5b5d78;font-size:13px">Reply to this email to answer ${
      escapeHtml(name)
    } directly.</p></div>`;

  return {
    from,
    to: [to],
    reply_to: [r.email],
    subject: `New early-access request: ${oneLine(r.academy).slice(0, 120)}`,
    text,
    html,
  };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response(null, { status: 405 });

  const apiKey = resendKey();
  const to = Deno.env.get("NOTIFY_TO") ?? "hello@sirajos.com";
  const from = Deno.env.get("NOTIFY_FROM") ?? "SirajOS <notifications@sirajos.com>";
  if (!apiKey) {
    // Leave requests pending; they're sent on the first call after the key is set.
    return Response.json({ ok: false, reason: "RESEND_API_KEY is not set" }, { status: 503 });
  }
  if (!apiKey.startsWith("re_")) {
    // Describes the value without logging any of it.
    console.error(
      `RESEND_API_KEY doesn't look like a Resend API key (those start with "re_"): ` +
        `it's ${apiKey.length} characters${/\s/.test(apiKey) ? " and contains spaces" : ""}`,
    );
  }

  // Claim every request not yet emailed in one UPDATE, so two overlapping
  // calls can't both claim the same request.
  const { data: claimed, error } = await db
    .from("early_access_requests")
    .update({ notified_at: new Date().toISOString() })
    .is("notified_at", null)
    .select("id, created_at, name, email, academy, institution_type, student_count");
  if (error) {
    console.error("Could not claim requests:", error.message);
    return Response.json({ ok: false }, { status: 500 });
  }

  const failed: string[] = [];
  for (const r of (claimed ?? []) as EarlyAccessRequest[]) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(email(r, from, to)),
      });
      if (!res.ok) {
        failed.push(r.id);
        console.error(`Resend refused request ${r.id}:`, res.status, await res.text());
      }
    } catch (e) {
      failed.push(r.id);
      console.error(`Could not reach Resend for request ${r.id}:`, String(e));
    }
  }

  if (failed.length) {
    const { error: releaseError } = await db
      .from("early_access_requests")
      .update({ notified_at: null })
      .in("id", failed);
    if (releaseError) console.error("Could not release failed requests:", releaseError.message);
  }

  const sent = (claimed?.length ?? 0) - failed.length;
  return Response.json({ ok: failed.length === 0, sent, failed: failed.length });
});
