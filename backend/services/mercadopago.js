const { MercadoPagoConfig, OAuth, Preference, Payment } = require('mercadopago');
const config = require('../config');

// Cliente principal del Marketplace (tu aplicación)
const mpClient = new MercadoPagoConfig({
  accessToken: config.mp.accessToken,
  options: { timeout: 5000 }
});

const oauth = new OAuth(mpClient);
const preference = new Preference(mpClient);
const payment = new Payment(mpClient);

/**
 * Genera la URL de autorización OAuth para que un vendedor conecte su cuenta
 * @param {string} redirectUri - URL de callback después de autorizar
 * @param {string} state - Estado opcional para validar el callback
 */
function getAuthorizationUrl(redirectUri, state = '') {
  const params = new URLSearchParams({
    client_id: config.mp.clientId,
    response_type: 'code',
    platform_id: 'mp',
    redirect_uri: redirectUri,
  });
  
  if (state) {
    params.append('state', state);
  }
  
  return `https://auth.mercadopago.com.ar/authorization?${params.toString()}`;
}

/**
 * Intercambia el código de autorización por tokens de acceso
 * @param {string} code - Código recibido en el callback
 * @param {string} redirectUri - Misma URI usada en la autorización
 */
async function exchangeCodeForToken(code, redirectUri) {
  const tokenData = await oauth.create({
    body: {
      client_id: config.mp.clientId,
      client_secret: config.mp.clientSecret,
      grant_type: 'authorization_code',
      code: code,
      redirect_uri: redirectUri
    }
  });
  
  return {
    accessToken: tokenData.access_token,
    refreshToken: tokenData.refresh_token,
    userId: tokenData.user_id,
    publicKey: tokenData.public_key,
    expiresIn: tokenData.expires_in,
    tokenType: tokenData.token_type,
    scope: tokenData.scope,
  };
}

/**
 * Renueva el token de acceso usando el refresh token
 * @param {string} refreshToken - Refresh token del vendedor
 */
async function refreshAccessToken(refreshToken) {
  const tokenData = await oauth.create({
    body: {
      client_id: config.mp.clientId,
      client_secret: config.mp.clientSecret,
      grant_type: 'refresh_token',
      refresh_token: refreshToken
    }
  });
  
  return {
    accessToken: tokenData.access_token,
    refreshToken: tokenData.refresh_token,
    expiresIn: tokenData.expires_in,
  };
}

/**
 * Crea una preferencia de pago simple (sin split)
 * @param {Object} options - Opciones de la preferencia
 */
async function createPreference(options) {
  const { items, payer, backUrls, externalReference, notificationUrl } = options;
  
  const preferenceData = await preference.create({
    body: {
      items: items.map(item => ({
        title: item.title,
        quantity: item.quantity || 1,
        unit_price: item.unitPrice,
        currency_id: item.currency || 'ARS',
        description: item.description || '',
      })),
      payer: payer ? {
        email: payer.email,
        name: payer.name,
        surname: payer.surname,
      } : undefined,
      back_urls: backUrls ? {
        success: backUrls.success,
        failure: backUrls.failure,
        pending: backUrls.pending,
      } : undefined,
      auto_return: backUrls ? 'approved' : undefined,
      external_reference: externalReference || `ORDER-${Date.now()}`,
      notification_url: notificationUrl,
    }
  });
  
  return {
    id: preferenceData.id,
    initPoint: preferenceData.init_point,
    sandboxInitPoint: preferenceData.sandbox_init_point,
    externalReference: preferenceData.external_reference,
  };
}

/**
 * Crea una preferencia de pago con Split Payment (Marketplace)
 * El pago va al vendedor y el marketplace cobra una comisión
 * @param {Object} options - Opciones de la preferencia
 * @param {Object} seller - Datos del vendedor conectado
 * @param {number} marketplaceFee - Comisión del marketplace (monto fijo o porcentaje)
 */
async function createSplitPreference(options, seller, marketplaceFee = null) {
  const { items, payer, backUrls, externalReference, notificationUrl } = options;
  
  // Calcular el total
  const total = items.reduce((sum, item) => sum + (item.unitPrice * (item.quantity || 1)), 0);
  
  // Calcular comisión del marketplace
  const fee = marketplaceFee !== null 
    ? marketplaceFee 
    : Math.round(total * (config.marketplaceFeePercent / 100) * 100) / 100;
  
  // Crear cliente con el access token del vendedor
  const sellerClient = new MercadoPagoConfig({
    accessToken: seller.accessToken,
    options: { timeout: 5000 }
  });
  
  const sellerPreference = new Preference(sellerClient);
  
  const preferenceData = await sellerPreference.create({
    body: {
      items: items.map(item => ({
        title: item.title,
        quantity: item.quantity || 1,
        unit_price: item.unitPrice,
        currency_id: item.currency || 'ARS',
        description: item.description || '',
      })),
      payer: payer ? {
        email: payer.email,
        name: payer.name,
        surname: payer.surname,
      } : undefined,
      back_urls: backUrls ? {
        success: backUrls.success,
        failure: backUrls.failure,
        pending: backUrls.pending,
      } : undefined,
      auto_return: backUrls ? 'approved' : undefined,
      external_reference: externalReference || `ORDER-${Date.now()}`,
      notification_url: notificationUrl,
      // Split Payment - Comisión del marketplace
      marketplace_fee: fee,
      // Identificar que es un pago de marketplace
      marketplace: config.mp.clientId,
    }
  });
  
  return {
    id: preferenceData.id,
    initPoint: preferenceData.init_point,
    sandboxInitPoint: preferenceData.sandbox_init_point,
    externalReference: preferenceData.external_reference,
    marketplaceFee: fee,
    sellerAmount: total - fee,
    total: total,
  };
}

/**
 * Obtiene información de un pago
 * @param {string} paymentId - ID del pago
 * @param {string} accessToken - Token del vendedor (opcional, usa el del marketplace si no se provee)
 */
async function getPayment(paymentId, accessToken = null) {
  const client = accessToken 
    ? new MercadoPagoConfig({ accessToken, options: { timeout: 5000 } })
    : mpClient;
  
  const paymentClient = new Payment(client);
  const paymentData = await paymentClient.get({ id: paymentId });
  
  return {
    id: paymentData.id,
    status: paymentData.status,
    statusDetail: paymentData.status_detail,
    amount: paymentData.transaction_amount,
    currency: paymentData.currency_id,
    paymentMethod: paymentData.payment_method_id,
    paymentType: paymentData.payment_type_id,
    externalReference: paymentData.external_reference,
    dateCreated: paymentData.date_created,
    dateApproved: paymentData.date_approved,
    payer: paymentData.payer,
    feeDetails: paymentData.fee_details,
    metadata: paymentData.metadata,
  };
}

module.exports = {
  mpClient,
  getAuthorizationUrl,
  exchangeCodeForToken,
  refreshAccessToken,
  createPreference,
  createSplitPreference,
  getPayment,
};
