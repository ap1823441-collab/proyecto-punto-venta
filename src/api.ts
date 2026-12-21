export type Organization = {
  name: string;
  slug: string;
};

export type FeedbackKind = "opinion" | "complaint";

export type FeedbackInput = {
  kind: FeedbackKind;
  message: string;
  rating: number | null;
  customerName: string | null;
  customerEmail: string | null;
  contactConsent: boolean;
  website: string;
};

const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
const apiBaseUrl = (configuredBaseUrl || (import.meta.env.DEV ? "http://localhost:3000" : "")).replace(/\/+$/, "");

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  if (!apiBaseUrl) {
    throw new Error("La dirección de la API no está configurada.");
  }

  const headers = new Headers(init?.headers);
  headers.set("Accept", "application/json");
  if (init?.body) headers.set("Content-Type", "application/json");

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      ...init,
      headers
    });
  } catch {
    throw new Error("No pudimos conectar con el servicio. Intenta de nuevo más tarde.");
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message = payload?.error?.message;
    throw new Error(typeof message === "string" ? message : "No pudimos completar la solicitud.");
  }
  return payload as T;
}

export function getPublicOrganization(slug: string): Promise<{ organization: Organization }> {
  return request(`/api/v1/public/organizations/${encodeURIComponent(slug)}`);
}

export function submitFeedback(slug: string, input: FeedbackInput): Promise<{ status: "received"; message: string }> {
  return request(`/api/v1/public/organizations/${encodeURIComponent(slug)}/feedback`, {
    method: "POST",
    body: JSON.stringify(input)
  });
}
