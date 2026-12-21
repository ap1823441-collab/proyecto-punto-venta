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

export type StaffOrganization = {
  id: string;
  name: string;
  slug: string;
  role: "owner" | "admin" | "manager" | "cashier" | "viewer";
};

export type Product = {
  id: string;
  organizationId: string;
  sku: string;
  barcode: string | null;
  name: string;
  priceCents: number | string;
  taxBps: number;
  priceIncludesTax: boolean;
  trackInventory: boolean;
  stockQuantity: number | string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ProductInput = {
  sku: string;
  barcode: string | null;
  name: string;
  priceCents: number;
  taxBps: number;
  priceIncludesTax: boolean;
  trackInventory: boolean;
  stockQuantity: number;
};

const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
const apiBaseUrl = (configuredBaseUrl || (import.meta.env.DEV ? "http://localhost:3000" : "")).replace(/\/+$/, "");

export class ApiError extends Error {
  readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.name = "ApiError";
    this.code = code;
  }
}

async function request<T>(path: string, init?: RequestInit, accessToken?: string): Promise<T> {
  if (!apiBaseUrl) {
    throw new Error("La dirección de la API no está configurada.");
  }

  const headers = new Headers(init?.headers);
  headers.set("Accept", "application/json");
  if (init?.body) headers.set("Content-Type", "application/json");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      ...init,
      headers,
      cache: "no-store"
    });
  } catch {
    throw new Error("No pudimos conectar con el servicio. Intenta de nuevo más tarde.");
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message = payload?.error?.message;
    const code = payload?.error?.code;
    throw new ApiError(
      typeof message === "string" ? message : "No pudimos completar la solicitud.",
      typeof code === "string" ? code : "REQUEST_FAILED"
    );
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

export function getStaffOrganizations(accessToken: string): Promise<{ organizations: StaffOrganization[] }> {
  return request("/api/v1/staff/organizations", undefined, accessToken);
}

export function getProducts(accessToken: string, organizationId: string, search = ""): Promise<{ products: Product[] }> {
  const query = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
  return request(
    `/api/v1/staff/organizations/${encodeURIComponent(organizationId)}/products${query}`,
    undefined,
    accessToken
  );
}

export function createProduct(accessToken: string, organizationId: string, product: ProductInput): Promise<{ product: Product }> {
  return request(`/api/v1/staff/organizations/${encodeURIComponent(organizationId)}/products`, {
    method: "POST",
    body: JSON.stringify(product)
  }, accessToken);
}

export function updateProduct(accessToken: string, organizationId: string, productId: string, changes: Partial<ProductInput> & { active?: boolean }): Promise<{ product: Product }> {
  return request(`/api/v1/staff/organizations/${encodeURIComponent(organizationId)}/products/${encodeURIComponent(productId)}`, {
    method: "PATCH",
    body: JSON.stringify(changes)
  }, accessToken);
}

export type CashShift = {
  id: string;
  openedAt?: string;
  openingCashCents: number | string;
};

export type CheckoutInput = {
  items: Array<{ productId: string; quantity: number }>;
  paymentMethod: "cash" | "card" | "transfer";
  tenderedCents: number;
  idempotencyKey: string;
};

export type SaleReceipt = {
  sale_id: string;
  subtotal_cents: number | string;
  tax_cents: number | string;
  total_cents: number | string;
  change_cents: number | string;
  replayed: boolean;
};

export type SaleSummary = {
  id: string;
  paymentMethod: "cash" | "card" | "transfer";
  subtotalCents: number | string;
  taxCents: number | string;
  totalCents: number | string;
  changeCents: number | string;
  status: "completed" | "voided";
  createdAt: string;
};

export function getCashShift(accessToken: string, organizationId: string): Promise<{ shift: CashShift | null }> {
  return request(`/api/v1/staff/organizations/${encodeURIComponent(organizationId)}/cash-shift`, undefined, accessToken);
}

export function openCashShift(accessToken: string, organizationId: string, openingCashCents: number): Promise<{ shift: CashShift }> {
  return request(`/api/v1/staff/organizations/${encodeURIComponent(organizationId)}/cash-shifts`, {
    method: "POST",
    body: JSON.stringify({ openingCashCents })
  }, accessToken);
}

export function closeCashShift(accessToken: string, organizationId: string, shiftId: string, countedCashCents: number): Promise<{ closing: { shift_id: string; expected_cash: number | string; difference_cash: number | string; closed_at: string } }> {
  return request(`/api/v1/staff/organizations/${encodeURIComponent(organizationId)}/cash-shifts/${encodeURIComponent(shiftId)}/close`, {
    method: "POST",
    body: JSON.stringify({ countedCashCents })
  }, accessToken);
}

export function checkoutSale(accessToken: string, organizationId: string, input: CheckoutInput): Promise<{ sale: SaleReceipt }> {
  return request(`/api/v1/staff/organizations/${encodeURIComponent(organizationId)}/sales`, {
    method: "POST",
    body: JSON.stringify(input)
  }, accessToken);
}

export function getSales(accessToken: string, organizationId: string): Promise<{ sales: SaleSummary[] }> {
  return request(`/api/v1/staff/organizations/${encodeURIComponent(organizationId)}/sales`, undefined, accessToken);
}

export type FeedbackStatus = "new" | "in_review" | "resolved";

export type CustomerFeedback = {
  id: number | string;
  kind: FeedbackKind;
  rating: number | null;
  customerName: string | null;
  customerEmail: string | null;
  contactConsent: boolean;
  message: string;
  status: FeedbackStatus;
  staffResponse: string | null;
  createdAt: string;
  respondedAt: string | null;
};

export function getFeedback(accessToken: string, organizationId: string, status = ""): Promise<{ feedback: CustomerFeedback[] }> {
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  return request(
    `/api/v1/staff/organizations/${encodeURIComponent(organizationId)}/feedback${query}`,
    undefined,
    accessToken
  );
}

export function updateFeedback(
  accessToken: string,
  organizationId: string,
  feedbackId: number | string,
  changes: { status: FeedbackStatus; staffResponse: string | null }
): Promise<{ feedback: CustomerFeedback }> {
  return request(
    `/api/v1/staff/organizations/${encodeURIComponent(organizationId)}/feedback/${encodeURIComponent(String(feedbackId))}`,
    { method: "PATCH", body: JSON.stringify(changes) },
    accessToken
  );
}
