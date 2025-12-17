const express = require('express');
const router = express.Router();
const config = require('../config');
const mpService = require('../services/mercadopago');
const sellersService = require('../services/sellers');

/**
 * POST /payments/create-preference
 * Crea una preferencia de pago simple (sin split)
 * Body: {
 *   items: [{ title, quantity, unitPrice, description? }],
 *   payer?: { email, name?, surname? },
 *   backUrls?: { success, failure, pending },
 *   externalReference?: string,
 * }
 */
router.post('/create-preference', async (req, res) => {
  try {
    const { items, payer, backUrls, externalReference } = req.body;
    
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'items is required and must be a non-empty array' });
    }
    
    const notificationUrl = `${config.appUrl}/webhooks/payments`;
    
    const preference = await mpService.createPreference({
      items,
      payer,
      backUrls,
      externalReference,
      notificationUrl,
    });
    
    res.json({
      success: true,
      preference: {
        id: preference.id,
        initPoint: preference.initPoint,
        sandboxInitPoint: preference.sandboxInitPoint,
        externalReference: preference.externalReference,
      }
    });
    
  } catch (err) {
    console.error('❌ Error creando preferencia:', err.message);
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /payments/create-split-preference
 * Crea una preferencia de pago con Split Payment (Marketplace)
 * El pago va al vendedor y el marketplace cobra una comisión
 * Body: {
 *   sellerId: string (userId de MP del vendedor),
 *   items: [{ title, quantity, unitPrice, description? }],
 *   payer?: { email, name?, surname? },
 *   backUrls?: { success, failure, pending },
 *   externalReference?: string,
 *   marketplaceFee?: number (monto fijo, si no se envía usa el % configurado),
 * }
 */
router.post('/create-split-preference', async (req, res) => {
  try {
    const { sellerId, items, payer, backUrls, externalReference, marketplaceFee } = req.body;
    
    if (!sellerId) {
      return res.status(400).json({ error: 'sellerId is required' });
    }
    
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'items is required and must be a non-empty array' });
    }
    
    // Obtener vendedor
    const seller = sellersService.getSellerByUserId(sellerId);
    
    if (!seller) {
      return res.status(404).json({ error: 'Seller not found. The seller must connect their MP account first.' });
    }
    
    if (!seller.active) {
      return res.status(400).json({ error: 'Seller is disconnected' });
    }
    
    const notificationUrl = `${config.appUrl}/webhooks/payments`;
    
    const preference = await mpService.createSplitPreference(
      {
        items,
        payer,
        backUrls,
        externalReference,
        notificationUrl,
      },
      seller,
      marketplaceFee
    );
    
    res.json({
      success: true,
      preference: {
        id: preference.id,
        initPoint: preference.initPoint,
        sandboxInitPoint: preference.sandboxInitPoint,
        externalReference: preference.externalReference,
        marketplaceFee: preference.marketplaceFee,
        sellerAmount: preference.sellerAmount,
        total: preference.total,
      }
    });
    
  } catch (err) {
    console.error('❌ Error creando split preference:', err.message);
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /payments/:paymentId
 * Obtiene información de un pago
 * Query params:
 *   - sellerId: userId de MP del vendedor (opcional, para pagos split)
 */
router.get('/:paymentId', async (req, res) => {
  try {
    const { paymentId } = req.params;
    const { sellerId } = req.query;
    
    let accessToken = null;
    
    if (sellerId) {
      const seller = sellersService.getSellerByUserId(sellerId);
      if (seller) {
        accessToken = seller.accessToken;
      }
    }
    
    const payment = await mpService.getPayment(paymentId, accessToken);
    
    res.json({
      success: true,
      payment,
    });
    
  } catch (err) {
    console.error('❌ Error obteniendo pago:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
