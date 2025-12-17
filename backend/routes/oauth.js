const express = require('express');
const router = express.Router();
const config = require('../config');
const mpService = require('../services/mercadopago');
const sellersService = require('../services/sellers');

/**
 * GET /oauth/authorize
 * Redirige al vendedor a Mercado Pago para autorizar la conexión
 * Query params:
 *   - internalId: ID del vendedor en tu sistema (opcional)
 *   - redirectUrl: URL a donde redirigir después del callback (opcional)
 */
router.get('/authorize', (req, res) => {
  const { internalId, redirectUrl } = req.query;
  
  // Crear state con información para el callback
  const state = Buffer.from(JSON.stringify({
    internalId: internalId || null,
    redirectUrl: redirectUrl || config.frontendUrl,
    timestamp: Date.now(),
  })).toString('base64');
  
  const callbackUrl = `${config.appUrl}/oauth/callback`;
  const authUrl = mpService.getAuthorizationUrl(callbackUrl, state);
  
  res.redirect(authUrl);
});

/**
 * GET /oauth/callback
 * Callback de Mercado Pago después de la autorización
 */
router.get('/callback', async (req, res) => {
  const { code, error, state } = req.query;
  
  // Decodificar state
  let stateData = { redirectUrl: config.frontendUrl };
  try {
    if (state) {
      stateData = JSON.parse(Buffer.from(state, 'base64').toString('utf8'));
    }
  } catch (err) {
    console.error('Error decodificando state:', err.message);
  }
  
  const redirectUrl = stateData.redirectUrl || config.frontendUrl;
  
  if (error) {
    console.error('❌ Error de autorización OAuth:', error);
    return res.redirect(`${redirectUrl}?mp_status=error&mp_error=${encodeURIComponent(error)}`);
  }
  
  if (!code) {
    return res.redirect(`${redirectUrl}?mp_status=error&mp_error=no_code`);
  }
  
  try {
    const callbackUrl = `${config.appUrl}/oauth/callback`;
    const tokenData = await mpService.exchangeCodeForToken(code, callbackUrl);
    
    console.log('✅ Vendedor conectado:', tokenData.userId);
    
    // Guardar vendedor
    const seller = sellersService.saveSeller({
      userId: tokenData.userId,
      accessToken: tokenData.accessToken,
      refreshToken: tokenData.refreshToken,
      publicKey: tokenData.publicKey,
      expiresIn: tokenData.expiresIn,
      internalId: stateData.internalId,
    });
    
    // Redirigir con éxito
    res.redirect(`${redirectUrl}?mp_status=success&mp_user_id=${tokenData.userId}`);
    
  } catch (err) {
    console.error('❌ Error intercambiando código:', err.message);
    res.redirect(`${redirectUrl}?mp_status=error&mp_error=${encodeURIComponent(err.message)}`);
  }
});

/**
 * POST /oauth/refresh
 * Renueva el token de acceso de un vendedor
 * Body: { userId: string }
 */
router.post('/refresh', async (req, res) => {
  const { userId } = req.body;
  
  if (!userId) {
    return res.status(400).json({ error: 'userId is required' });
  }
  
  const seller = sellersService.getSellerByUserId(userId);
  
  if (!seller) {
    return res.status(404).json({ error: 'Seller not found' });
  }
  
  try {
    const newTokens = await mpService.refreshAccessToken(seller.refreshToken);
    
    sellersService.updateSellerTokens(userId, newTokens);
    
    res.json({
      success: true,
      expiresIn: newTokens.expiresIn,
    });
    
  } catch (err) {
    console.error('❌ Error renovando token:', err.message);
    res.status(500).json({ error: err.message });
  }
});

/**
 * DELETE /oauth/disconnect/:userId
 * Desconecta un vendedor
 */
router.delete('/disconnect/:userId', (req, res) => {
  const { userId } = req.params;
  
  const success = sellersService.deactivateSeller(userId);
  
  if (success) {
    res.json({ success: true, message: 'Seller disconnected' });
  } else {
    res.status(404).json({ error: 'Seller not found' });
  }
});

module.exports = router;
