// Components
export { MPCheckoutButton } from './components/MPCheckoutButton';
export { MPSplitCheckoutButton } from './components/MPSplitCheckoutButton';
export { MPConnectButton } from './components/MPConnectButton';

// Hooks
export { useMercadoPago, useSellerConnection, useSellers } from './hooks/useMercadoPago';

// API functions
export * from './lib/api';

// Types
export type {
  PaymentItem,
  Payer,
  BackUrls,
  PreferenceResponse,
  Seller,
  PaymentInfo,
} from './lib/api';
