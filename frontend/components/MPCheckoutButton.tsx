'use client';

import React, { useState } from 'react';
import { useMercadoPago } from '../hooks/useMercadoPago';
import type { PaymentItem, Payer, BackUrls } from '../lib/api';

export interface MPCheckoutButtonProps {
  items: PaymentItem[];
  payer?: Payer;
  backUrls?: BackUrls;
  externalReference?: string;
  sandbox?: boolean;
  className?: string;
  children?: React.ReactNode;
  onError?: (error: string) => void;
  onLoading?: (loading: boolean) => void;
}

/**
 * Botón de Checkout Pro para pagos simples
 */
export function MPCheckoutButton({
  items,
  payer,
  backUrls,
  externalReference,
  sandbox = false,
  className,
  children,
  onError,
  onLoading,
}: MPCheckoutButtonProps) {
  const { checkout, loading, error } = useMercadoPago({ sandbox });
  const [internalLoading, setInternalLoading] = useState(false);

  const handleClick = async () => {
    setInternalLoading(true);
    onLoading?.(true);

    try {
      await checkout({
        items,
        payer,
        backUrls,
        externalReference,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error';
      onError?.(message);
    } finally {
      setInternalLoading(false);
      onLoading?.(false);
    }
  };

  const isLoading = loading || internalLoading;

  return (
    <button
      onClick={handleClick}
      disabled={isLoading}
      className={className}
      style={!className ? defaultButtonStyle : undefined}
    >
      {isLoading ? 'Procesando...' : children || 'Pagar con Mercado Pago'}
    </button>
  );
}

const defaultButtonStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '8px',
  backgroundColor: '#009ee3',
  color: 'white',
  border: 'none',
  padding: '12px 24px',
  fontSize: '16px',
  fontWeight: 600,
  borderRadius: '8px',
  cursor: 'pointer',
};

export default MPCheckoutButton;
