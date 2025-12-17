require('dotenv').config();

module.exports = {
  // Credenciales de Mercado Pago (Marketplace/Integrador)
  mp: {
    accessToken: process.env.MP_ACCESS_TOKEN,
    publicKey: process.env.MP_PUBLIC_KEY,
    clientId: process.env.MP_CLIENT_ID,
    clientSecret: process.env.MP_CLIENT_SECRET,
    webhookSecret: process.env.MP_WEBHOOK_SECRET,
  },
  
  // URLs
  appUrl: process.env.APP_URL || 'http://localhost:3001',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
  
  // Servidor
  port: process.env.PORT || 3001,
  
  // Comisión del marketplace (porcentaje)
  marketplaceFeePercent: parseFloat(process.env.MARKETPLACE_FEE_PERCENT) || 10,
};
