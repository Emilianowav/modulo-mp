const express = require('express');
const cors = require('cors');
const config = require('./config');

// Importar rutas
const oauthRoutes = require('./routes/oauth');
const paymentsRoutes = require('./routes/payments');
const webhooksRoutes = require('./routes/webhooks');
const sellersRoutes = require('./routes/sellers');
const productsRoutes = require('./routes/products');
const paymentLinksRoutes = require('./routes/paymentLinks');
const subscriptionsRoutes = require('./routes/subscriptions');

const app = express();

// Middleware
app.use(cors({
  origin: config.frontendUrl,
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rutas
app.use('/oauth', oauthRoutes);
app.use('/payments', paymentsRoutes);
app.use('/webhooks', webhooksRoutes);
app.use('/sellers', sellersRoutes);
app.use('/products', productsRoutes);
app.use('/payment-links', paymentLinksRoutes);
app.use('/pay', paymentLinksRoutes); // Alias para páginas de pago
app.use('/subscriptions', subscriptionsRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Info del módulo
app.get('/', (req, res) => {
  res.json({
    name: '@mp-module/backend',
    version: '1.0.0',
    description: 'Módulo de Mercado Pago para integración SaaS',
    endpoints: {
      oauth: {
        authorize: 'GET /oauth/authorize?internalId=xxx&redirectUrl=xxx',
        callback: 'GET /oauth/callback (interno)',
        refresh: 'POST /oauth/refresh { userId }',
        disconnect: 'DELETE /oauth/disconnect/:userId',
      },
      payments: {
        createPreference: 'POST /payments/create-preference',
        createSplitPreference: 'POST /payments/create-split-preference',
        getPayment: 'GET /payments/:paymentId',
      },
      products: {
        list: 'GET /products?sellerId=xxx',
        get: 'GET /products/:productId',
        create: 'POST /products',
        update: 'PUT /products/:productId',
        delete: 'DELETE /products/:productId',
      },
      paymentLinks: {
        list: 'GET /payment-links?sellerId=xxx',
        get: 'GET /payment-links/:identifier',
        create: 'POST /payment-links',
        update: 'PUT /payment-links/:linkId',
        delete: 'DELETE /payment-links/:linkId',
        checkout: 'POST /payment-links/:identifier/checkout',
        payPage: 'GET /pay/:slug (página de pago)',
      },
      subscriptions: {
        plans: {
          list: 'GET /subscriptions/plans?sellerId=xxx',
          get: 'GET /subscriptions/plans/:planId',
          create: 'POST /subscriptions/plans',
          update: 'PUT /subscriptions/plans/:planId',
          delete: 'DELETE /subscriptions/plans/:planId',
        },
        subscriptions: {
          list: 'GET /subscriptions?sellerId=xxx&planId=xxx&email=xxx',
          get: 'GET /subscriptions/:subscriptionId',
          subscribe: 'POST /subscriptions/subscribe',
          pause: 'POST /subscriptions/:subscriptionId/pause',
          resume: 'POST /subscriptions/:subscriptionId/resume',
          cancel: 'POST /subscriptions/:subscriptionId/cancel',
          sync: 'POST /subscriptions/:subscriptionId/sync',
        },
        checkoutPage: 'GET /subscriptions/checkout/:planId',
      },
      webhooks: {
        payments: 'POST /webhooks/payments (para MP)',
      },
      sellers: {
        list: 'GET /sellers',
        get: 'GET /sellers/:userId',
        update: 'PUT /sellers/:userId',
        delete: 'DELETE /sellers/:userId',
      },
    },
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('❌ Error:', err.message);
  res.status(500).json({ error: err.message });
});

// Iniciar servidor
app.listen(config.port, () => {
  console.log('');
  console.log('🚀 MP Module Backend corriendo en http://localhost:' + config.port);
  console.log('');
  console.log('📋 Endpoints disponibles:');
  console.log('   OAuth:');
  console.log('     GET  /oauth/authorize - Conectar vendedor');
  console.log('     POST /oauth/refresh - Renovar token');
  console.log('   Payments:');
  console.log('     POST /payments/create-preference - Pago simple');
  console.log('     POST /payments/create-split-preference - Pago con split');
  console.log('   Sellers:');
  console.log('     GET  /sellers - Listar vendedores');
  console.log('');
});

// Exportar para uso como módulo
module.exports = {
  app,
  webhookEvents: webhooksRoutes.events,
};
