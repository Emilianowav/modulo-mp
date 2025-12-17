const crypto = require('crypto');
const config = require('../config');

/**
 * Middleware para validar la firma HMAC de webhooks de Mercado Pago
 */
function validateWebhookSignature(req, res, next) {
  // Si no hay secret configurado, permitir (desarrollo)
  if (!config.mp.webhookSecret || config.mp.webhookSecret === 'TU_WEBHOOK_SECRET_AQUI') {
    console.warn('⚠️ WEBHOOK_SECRET no configurado - sin validación de firma');
    return next();
  }

  const xSignature = req.headers['x-signature'] || '';
  const xRequestId = req.headers['x-request-id'] || '';
  const dataId = req.query['data.id'] || '';

  if (!xSignature) {
    console.warn('⚠️ Webhook sin firma x-signature');
    return next(); // Permitir para desarrollo
  }

  // Extraer ts y v1 del header x-signature
  const parts = xSignature.split(',');
  let ts = null;
  let hash = null;

  for (const part of parts) {
    const [key, value] = part.split('=');
    if (key?.trim() === 'ts') ts = value?.trim();
    if (key?.trim() === 'v1') hash = value?.trim();
  }

  if (!ts || !hash) {
    console.warn('⚠️ Webhook con firma incompleta');
    return res.status(401).json({ error: 'Invalid signature format' });
  }

  // Construir el manifest según la documentación de MP
  const manifest = `id:${dataId};request-id:${xRequestId};ts:${ts};`;

  // Calcular HMAC SHA256
  const calculatedHash = crypto
    .createHmac('sha256', config.mp.webhookSecret)
    .update(manifest)
    .digest('hex');

  // Comparar hashes
  if (calculatedHash !== hash) {
    console.error('❌ Webhook con firma inválida');
    return res.status(401).json({ error: 'Invalid signature' });
  }

  console.log('✅ Webhook con firma válida');
  next();
}

module.exports = { validateWebhookSignature };
