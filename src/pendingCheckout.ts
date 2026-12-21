import type { CheckoutInput } from "./api";

export type PendingCheckout = {
  organizationId: string;
  input: CheckoutInput;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function storageKey(userId: string, organizationId: string) {
  return `palomina.pending-checkout.v1.${userId}.${organizationId}`;
}

function activeStorageKey(userId: string) {
  return `palomina.pending-checkout.active.v1.${userId}`;
}

export function getPendingCheckoutOrganization(userId: string, organizationIds: string[]): string | null {
  try {
    const organizationId = window.sessionStorage.getItem(activeStorageKey(userId));
    return organizationId && organizationIds.includes(organizationId) ? organizationId : null;
  } catch {
    return null;
  }
}

function isPendingCheckout(value: unknown, organizationId: string): value is PendingCheckout {
  if (!value || typeof value !== "object") return false;
  const pending = value as Partial<PendingCheckout>;
  const input = pending.input;
  return pending.organizationId === organizationId &&
    !!input && typeof input === "object" &&
    UUID_RE.test(input.idempotencyKey) &&
    Array.isArray(input.items) &&
    input.items.length > 0 && input.items.length <= 100 &&
    input.items.every(item => !!item && UUID_RE.test(item.productId) &&
      Number.isSafeInteger(item.quantity) && item.quantity > 0 && item.quantity <= 10000) &&
    ["cash", "card", "transfer"].includes(input.paymentMethod) &&
    Number.isSafeInteger(input.tenderedCents) && input.tenderedCents >= 0;
}

export function loadPendingCheckout(userId: string, organizationId: string): PendingCheckout | null {
  try {
    const raw = window.sessionStorage.getItem(storageKey(userId, organizationId));
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (isPendingCheckout(value, organizationId)) return value;
    window.sessionStorage.removeItem(storageKey(userId, organizationId));
  } catch {
    return null;
  }
  return null;
}

export function savePendingCheckout(userId: string, pending: PendingCheckout): boolean {
  try {
    window.sessionStorage.setItem(
      storageKey(userId, pending.organizationId),
      JSON.stringify(pending)
    );
    window.sessionStorage.setItem(activeStorageKey(userId), pending.organizationId);
    return true;
  } catch {
    return false;
  }
}

export function clearPendingCheckout(userId: string, organizationId: string) {
  try {
    window.sessionStorage.removeItem(storageKey(userId, organizationId));
    if (window.sessionStorage.getItem(activeStorageKey(userId)) === organizationId) {
      window.sessionStorage.removeItem(activeStorageKey(userId));
    }
  } catch {
    // The request may already be committed; the in-memory state still clears.
  }
}
