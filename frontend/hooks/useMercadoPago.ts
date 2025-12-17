'use client';

import { useState, useCallback, useEffect } from 'react';
import * as api from '../lib/api';

export interface UseMercadoPagoOptions {
  sandbox?: boolean;
}

export function useMercadoPago(options: UseMercadoPagoOptions = {}) {
  const { sandbox = false } = options;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Crea una preferencia de pago y redirige al checkout
   */
  const checkout = useCallback(async (params: {
    items: api.PaymentItem[];
    payer?: api.Payer;
    backUrls?: api.BackUrls;
    externalReference?: string;
  }) => {
    setLoading(true);
    setError(null);

    try {
      const result = await api.createPreference(params);
      const redirectUrl = sandbox 
        ? result.preference.sandboxInitPoint 
        : result.preference.initPoint;

      window.location.href = redirectUrl;
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error creating preference';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [sandbox]);

  /**
   * Crea una preferencia de pago con split y redirige al checkout
   */
  const splitCheckout = useCallback(async (params: {
    sellerId: string;
    items: api.PaymentItem[];
    payer?: api.Payer;
    backUrls?: api.BackUrls;
    externalReference?: string;
    marketplaceFee?: number;
  }) => {
    setLoading(true);
    setError(null);

    try {
      const result = await api.createSplitPreference(params);
      const redirectUrl = sandbox 
        ? result.preference.sandboxInitPoint 
        : result.preference.initPoint;

      window.location.href = redirectUrl;
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error creating split preference';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [sandbox]);

  /**
   * Obtiene información de un pago
   */
  const getPayment = useCallback(async (paymentId: string, sellerId?: string) => {
    setLoading(true);
    setError(null);

    try {
      const result = await api.getPayment(paymentId, sellerId);
      return result.payment;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error getting payment';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    checkout,
    splitCheckout,
    getPayment,
    loading,
    error,
  };
}

export function useSellerConnection() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<{
    status: 'success' | 'error' | null;
    userId?: string;
    error?: string;
  }>({ status: null });

  // Verificar parámetros de URL al montar (callback de OAuth)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const params = new URLSearchParams(window.location.search);
    const mpStatus = params.get('mp_status');
    const mpUserId = params.get('mp_user_id');
    const mpError = params.get('mp_error');

    if (mpStatus === 'success' && mpUserId) {
      setConnectionStatus({ status: 'success', userId: mpUserId });
      // Limpiar URL
      window.history.replaceState({}, '', window.location.pathname);
    } else if (mpStatus === 'error') {
      setConnectionStatus({ status: 'error', error: mpError || 'Unknown error' });
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  /**
   * Inicia el flujo de conexión OAuth
   */
  const connect = useCallback((options?: { internalId?: string; redirectUrl?: string }) => {
    const url = api.getConnectUrl(options);
    window.location.href = url;
  }, []);

  /**
   * Desconecta un vendedor
   */
  const disconnect = useCallback(async (userId: string) => {
    setLoading(true);
    setError(null);

    try {
      await api.disconnectSeller(userId);
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error disconnecting';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Renueva el token de un vendedor
   */
  const refreshToken = useCallback(async (userId: string) => {
    setLoading(true);
    setError(null);

    try {
      const result = await api.refreshSellerToken(userId);
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error refreshing token';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    connect,
    disconnect,
    refreshToken,
    connectionStatus,
    loading,
    error,
  };
}

export function useSellers() {
  const [sellers, setSellers] = useState<api.Seller[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSellers = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const result = await api.getSellers();
      setSellers(result.sellers);
      return result.sellers;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error fetching sellers';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSellers();
  }, [fetchSellers]);

  return {
    sellers,
    loading,
    error,
    refetch: fetchSellers,
  };
}
