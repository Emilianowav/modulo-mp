'use client';

import React from 'react';
import { useSellerConnection } from '../hooks/useMercadoPago';

export interface MPConnectButtonProps {
  internalId?: string;
  redirectUrl?: string;
  className?: string;
  children?: React.ReactNode;
}

/**
 * Botón para conectar cuenta de Mercado Pago (OAuth)
 * Permite que vendedores conecten su cuenta MP a tu marketplace
 */
export function MPConnectButton({
  internalId,
  redirectUrl,
  className,
  children,
}: MPConnectButtonProps) {
  const { connect } = useSellerConnection();

  const handleClick = () => {
    connect({ internalId, redirectUrl });
  };

  return (
    <button
      onClick={handleClick}
      className={className}
      style={!className ? defaultButtonStyle : undefined}
    >
      {children || 'Conectar Mercado Pago'}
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

export default MPConnectButton;
