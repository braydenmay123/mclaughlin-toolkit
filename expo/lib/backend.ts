/**
 * McLaughlin API (Cloudflare Worker). Preview address while developing,
 * published address in production builds.
 */
const PREVIEW_URL = "https://6z8nz65c7pq21ovpp8uqk-web-mclaughlin-api.rork.live";
const PUBLIC_URL = "https://home-buyers-planning-tool.rork.app";

export const BACKEND_URL: string = __DEV__ ? PREVIEW_URL : PUBLIC_URL;

export type QuoteField = { label: string; value: string };

export type QuoteRequestPayload = {
  contactName: string;
  contactEmail: string;
  consent: boolean;
  website: string;
  fields: QuoteField[];
};

const ERROR_MESSAGES: Record<string, string> = {
  consent_required: "Please confirm your consent before submitting.",
  name_required: "Please enter your full name.",
  email_invalid: "Please enter a valid email address.",
  fields_required: "Some required information is missing.",
  interest_required: "Please choose what you're most interested in.",
};

export type ContactPayload = {
  name: string;
  email: string;
  phone?: string;
  interest: string;
  notes?: string;
  pageSource: string;
  honeypot: string;
};

/** Sends a lead to the advisor. Stored on the server first, then emailed. Retries network failures twice. */
export async function submitContact(payload: ContactPayload): Promise<{ id: string }> {
  let lastError: Error = new Error("We couldn't reach our server. Check your connection and try again.");
  for (let attempt = 0; attempt < 3; attempt++) {
    let res: Response;
    try {
      res = await fetch(`${BACKEND_URL}/api/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch {
      await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
      continue;
    }
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; id?: string; error?: string };
    if (res.ok && data.ok) return { id: data.id ?? "" };
    lastError = new Error(ERROR_MESSAGES[data.error ?? ""] ?? "Something went wrong sending your details. Please try again.");
    if (res.status < 500) break;
    await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
  }
  throw lastError;
}

export async function submitInsuranceQuote(payload: QuoteRequestPayload): Promise<{ id: string }> {
  let res: Response;
  try {
    res = await fetch(`${BACKEND_URL}/api/insurance-quote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error("We couldn't reach our server. Check your connection and try again.");
  }
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; id?: string; error?: string };
  if (!res.ok || !data.ok) {
    throw new Error(ERROR_MESSAGES[data.error ?? ""] ?? "Something went wrong sending your request. Please try again.");
  }
  return { id: data.id ?? "" };
}
