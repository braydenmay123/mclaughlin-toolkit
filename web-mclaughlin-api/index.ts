import { DurableObject } from "cloudflare:workers";

interface Env {
  QUOTE_INBOX: DurableObjectNamespace<QuoteInbox>;
  EXPO_PUBLIC_TOOLKIT_URL: string;
  EXPO_PUBLIC_RORK_TOOLKIT_SECRET_KEY: string;
}

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
};

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: CORS_HEADERS });
}

type Field = { label: string; value: string };

type QuoteSubmission = {
  fields: Field[];
  contactName: string;
  contactEmail: string;
};

const MAX_FIELDS = 80;
const MAX_LABEL = 120;
const MAX_VALUE = 2000;
const RETRY_DELAY_MS = 15 * 60 * 1000;

function str(v: unknown, max: number): string {
  if (typeof v !== "string") return "";
  return v.trim().slice(0, max);
}

function validate(body: unknown): QuoteSubmission | string {
  if (!body || typeof body !== "object") return "invalid_body";
  const b = body as Record<string, unknown>;
  if (typeof b.website === "string" && b.website.length > 0) return "spam";
  if (b.consent !== true) return "consent_required";
  const contactName = str(b.contactName, 120);
  const contactEmail = str(b.contactEmail, 200);
  if (contactName.length < 2) return "name_required";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) return "email_invalid";
  if (!Array.isArray(b.fields)) return "fields_required";
  const fields: Field[] = [];
  for (const raw of b.fields.slice(0, MAX_FIELDS)) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const label = str(r.label, MAX_LABEL);
    const value = str(r.value, MAX_VALUE);
    if (label && value) fields.push({ label, value });
  }
  if (fields.length === 0) return "fields_required";
  return { fields, contactName, contactEmail };
}

export class QuoteInbox extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS submissions (
          id TEXT PRIMARY KEY,
          created_at TEXT NOT NULL,
          contact_name TEXT NOT NULL,
          contact_email TEXT NOT NULL,
          fields_json TEXT NOT NULL,
          emailed INTEGER NOT NULL DEFAULT 0,
          attempts INTEGER NOT NULL DEFAULT 0
        )
      `);
    });
  }

  async submit(sub: QuoteSubmission): Promise<{ id: string; emailed: boolean }> {
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    this.ctx.storage.sql.exec(
      `INSERT INTO submissions (id, created_at, contact_name, contact_email, fields_json) VALUES (?, ?, ?, ?, ?)`,
      id,
      createdAt,
      sub.contactName,
      sub.contactEmail,
      JSON.stringify(sub.fields),
    );
    const emailed = await this.sendEmail(id, createdAt, sub.fields);
    if (!emailed) await this.scheduleRetry();
    return { id, emailed };
  }

  private async sendEmail(id: string, createdAt: string, fields: Field[]): Promise<boolean> {
    try {
      const res = await fetch(`${this.env.EXPO_PUBLIC_TOOLKIT_URL}/v2/email/form-submission`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.env.EXPO_PUBLIC_RORK_TOOLKIT_SECRET_KEY}`,
        },
        body: JSON.stringify({
          form: "Insurance Quote Request",
          fields: [...fields, { label: "Submitted", value: createdAt }, { label: "Reference", value: id }],
        }),
      });
      this.ctx.storage.sql.exec(
        `UPDATE submissions SET attempts = attempts + 1, emailed = ? WHERE id = ?`,
        res.ok ? 1 : 0,
        id,
      );
      if (!res.ok) console.error("quote_email_failed", res.status, await res.text().catch(() => ""));
      return res.ok;
    } catch (err) {
      console.error("quote_email_error", String(err));
      this.ctx.storage.sql.exec(`UPDATE submissions SET attempts = attempts + 1 WHERE id = ?`, id);
      return false;
    }
  }

  private async scheduleRetry(): Promise<void> {
    const existing = await this.ctx.storage.getAlarm();
    if (existing === null) await this.ctx.storage.setAlarm(Date.now() + RETRY_DELAY_MS);
  }

  async alarm(): Promise<void> {
    const rows = this.ctx.storage.sql
      .exec<{ id: string; created_at: string; fields_json: string }>(
        `SELECT id, created_at, fields_json FROM submissions WHERE emailed = 0 AND attempts < 20 ORDER BY created_at LIMIT 20`,
      )
      .toArray();
    let pending = false;
    for (const row of rows) {
      const ok = await this.sendEmail(row.id, row.created_at, JSON.parse(row.fields_json) as Field[]);
      if (!ok) pending = true;
    }
    if (pending) await this.ctx.storage.setAlarm(Date.now() + RETRY_DELAY_MS);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    const url = new URL(request.url);
    if (url.pathname === "/ping") {
      return json({ ok: true, now: new Date().toISOString() });
    }
    if (url.pathname === "/api/insurance-quote" && request.method === "POST") {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return json({ error: "invalid_json" }, 400);
      }
      const result = validate(body);
      if (typeof result === "string") {
        if (result === "spam") return json({ ok: true });
        return json({ error: result }, 400);
      }
      const stub = env.QUOTE_INBOX.get(env.QUOTE_INBOX.idFromName("inbox"));
      const { id } = await stub.submit(result);
      return json({ ok: true, id });
    }
    return json({ error: "not_found" }, 404);
  },
} satisfies ExportedHandler<Env>;
