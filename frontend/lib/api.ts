const API_URL = process.env.NEXT_PUBLIC_MP_API_URL || 'http://localhost:3001';

export interface PaymentItem {
  title: string;
  quantity?: number;
  unitPrice: number;
  description?: string;
  currency?: string;
}

export interface Payer {
  email: string;
  name?: string;
  surname?: string;
}

export interface BackUrls {
  success: string;
  failure: string;
  pending: string;
}

export interface PreferenceResponse {
  success: boolean;
  preference: {
    id: string;
    initPoint: string;
    sandboxInitPoint: string;
    externalReference: string;
    marketplaceFee?: number;
    sellerAmount?: number;
    total?: number;
  };
}

export interface Seller {
  userId: string;
  internalId?: string;
  email?: string;
  businessName?: string;
  connectedAt: string;
  updatedAt: string;
  active: boolean;
  hasAccessToken: boolean;
}

export interface PaymentInfo {
  id: string;
  status: string;
  statusDetail: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  paymentType: string;
  externalReference: string;
  dateCreated: string;
  dateApproved?: string;
}

/**
 * Crea una preferencia de pago simple
 */
export async function createPreference(options: {
  items: PaymentItem[];
  payer?: Payer;
  backUrls?: BackUrls;
  externalReference?: string;
}): Promise<PreferenceResponse> {
  const response = await fetch(`${API_URL}/payments/create-preference`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(options),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Error creating preference');
  }

  return response.json();
}

/**
 * Crea una preferencia de pago con Split Payment (Marketplace)
 */
export async function createSplitPreference(options: {
  sellerId: string;
  items: PaymentItem[];
  payer?: Payer;
  backUrls?: BackUrls;
  externalReference?: string;
  marketplaceFee?: number;
}): Promise<PreferenceResponse> {
  const response = await fetch(`${API_URL}/payments/create-split-preference`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(options),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Error creating split preference');
  }

  return response.json();
}

/**
 * Obtiene información de un pago
 */
export async function getPayment(paymentId: string, sellerId?: string): Promise<{ success: boolean; payment: PaymentInfo }> {
  const params = sellerId ? `?sellerId=${sellerId}` : '';
  const response = await fetch(`${API_URL}/payments/${paymentId}${params}`);

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Error getting payment');
  }

  return response.json();
}

/**
 * Obtiene la URL de autorización OAuth para conectar un vendedor
 */
export function getConnectUrl(options?: { internalId?: string; redirectUrl?: string }): string {
  const params = new URLSearchParams();
  if (options?.internalId) params.append('internalId', options.internalId);
  if (options?.redirectUrl) params.append('redirectUrl', options.redirectUrl);
  
  const queryString = params.toString();
  return `${API_URL}/oauth/authorize${queryString ? `?${queryString}` : ''}`;
}

/**
 * Obtiene todos los vendedores conectados
 */
export async function getSellers(): Promise<{ success: boolean; count: number; sellers: Seller[] }> {
  const response = await fetch(`${API_URL}/sellers`);

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Error getting sellers');
  }

  return response.json();
}

/**
 * Obtiene un vendedor por su User ID
 */
export async function getSeller(userId: string): Promise<{ success: boolean; seller: Seller }> {
  const response = await fetch(`${API_URL}/sellers/${userId}`);

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Error getting seller');
  }

  return response.json();
}

/**
 * Desconecta un vendedor
 */
export async function disconnectSeller(userId: string): Promise<{ success: boolean }> {
  const response = await fetch(`${API_URL}/oauth/disconnect/${userId}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Error disconnecting seller');
  }

  return response.json();
}

/**
 * Renueva el token de un vendedor
 */
export async function refreshSellerToken(userId: string): Promise<{ success: boolean; expiresIn: number }> {
  const response = await fetch(`${API_URL}/oauth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Error refreshing token');
  }

  return response.json();
}
