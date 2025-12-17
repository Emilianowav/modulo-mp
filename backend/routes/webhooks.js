const express = require('express');
const router = express.Router();
const mpService = require('../services/mercadopago');
const sellersService = require('../services/sellers');
const { validateWebhookSignature } = require('../middleware/webhook');

// Event emitter para notificar a la aplicación principal
const EventEmitter = require('events');
const webhookEvents = new EventEmitter();

/**
 * POST /webhooks/payments
 * Recibe notificaciones de pago de Mercado Pago
 */
router.post('/payments', validateWebhookSignature, async (req, res) => {
  try {
    const { type, action, data } = req.body;
    
    console.log('');
    console.log('🔔 WEBHOOK RECIBIDO');
    console.log('   Type:', type);
    console.log('   Action:', action);
    console.log('   Data ID:', data?.id);
    
    // Responder inmediatamente para evitar reintentos
    res.status(200).send('OK');
    
    // Procesar en background
    if (type === 'payment') {
      await processPaymentNotification(data?.id, action);
    }
    
  } catch (err) {
    console.error('❌ Error procesando webhook:', err.message);
    res.status(500).send('Error');
  }
});

/**
 * Procesa una notificación de pago
 */
async function processPaymentNotification(paymentId, action) {
  if (!paymentId) {
    console.log('   ⚠️ No se recibió ID de pago');
    return;
  }
  
  try {
    const payment = await mpService.getPayment(paymentId);
    
    console.log('');
    console.log('💳 DETALLES DEL PAGO:');
    console.log('   ID:', payment.id);
    console.log('   Status:', payment.status);
    console.log('   Status Detail:', payment.statusDetail);
    console.log('   Monto:', payment.amount, payment.currency);
    console.log('   Método:', payment.paymentMethod);
    console.log('   External Reference:', payment.externalReference);
    
    // Emitir evento para que la aplicación principal lo maneje
    webhookEvents.emit('payment', {
      action,
      payment,
    });
    
    // Emitir eventos específicos por estado
    switch (payment.status) {
      case 'approved':
        console.log('   ✅ Pago APROBADO');
        webhookEvents.emit('payment.approved', payment);
        break;
      case 'pending':
        console.log('   ⏳ Pago PENDIENTE');
        webhookEvents.emit('payment.pending', payment);
        break;
      case 'rejected':
        console.log('   ❌ Pago RECHAZADO');
        webhookEvents.emit('payment.rejected', payment);
        break;
      case 'cancelled':
        console.log('   🚫 Pago CANCELADO');
        webhookEvents.emit('payment.cancelled', payment);
        break;
      case 'refunded':
        console.log('   💰 Pago REEMBOLSADO');
        webhookEvents.emit('payment.refunded', payment);
        break;
      default:
        console.log('   ℹ️ Estado:', payment.status);
    }
    
  } catch (err) {
    console.error('   ❌ Error consultando pago:', err.message);
  }
}

// Exportar el event emitter para que la app principal pueda suscribirse
router.events = webhookEvents;

module.exports = router;
