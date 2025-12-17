'use client';

import React, { useState } from 'react';
import { useMercadoPago } from '../hooks/useMercadoPago';
import type { PaymentItem, Payer, BackUrls } from '../lib/api';

export interface MPSplitCheckoutButtonProps {
  sellerId: string;
  items: PaymentItem[];
  payer?: Payer;
  backUrls?: BackUrls;
  externalReference?: string;
  marketplaceFee?: number;
  sandbox?: boolean;
  className?: string;
  children?: React.ReactNode;
  onError?: (error: string) => void;
  onLoading?: (loading: boolean) => void;
}

/**
 * Botón de Checkout con Split Payment (Marketplace)
 * El pago va al vendedor y el marketplace cobra una comisión
 */
export function MPSplitCheckoutButton({
  sellerId,
  items,
  payer,
  backUrls,
  externalReference,
  marketplaceFee,
  sandbox = false,
  className,
  children,
  onError,
  onLoading,
}: MPSplitCheckoutButtonProps) {
  const { splitCheckout, loading, error } = useMercadoPago({ sandbox });
  const [internalLoading, setInternalLoading] = useState(false);

  const handleClick = async () => {
    setInternalLoading(true);
    onLoading?.(true);

    try {
      await splitCheckout({
        sellerId,
        items,
        payer,
        backUrls,
        externalReference,
        marketplaceFee,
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
  backgroundColor: '#00a650',
  color: 'white',
  border: 'none',
  padding: '12px 24px',
  fontSize: '16px',
  fontWeight: 600,
  borderRadius: '8px',
  cursor: 'pointer',
};

export default MPSplitCheckoutButton;
