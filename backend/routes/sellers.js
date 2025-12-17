const express = require('express');
const router = express.Router();
const sellersService = require('../services/sellers');

/**
 * GET /sellers
 * Obtiene todos los vendedores conectados
 */
router.get('/', (req, res) => {
  const sellers = sellersService.getAllSellers();
  
  // Ocultar tokens sensibles en la respuesta
  const safeSellers = sellers.map(s => ({
    userId: s.userId,
    internalId: s.internalId,
    email: s.email,
    businessName: s.businessName,
    connectedAt: s.connectedAt,
    updatedAt: s.updatedAt,
    active: s.active,
    hasAccessToken: !!s.accessToken,
  }));
  
  res.json({
    success: true,
    count: safeSellers.length,
    sellers: safeSellers,
  });
});

/**
 * GET /sellers/:userId
 * Obtiene un vendedor por su User ID de MP
 */
router.get('/:userId', (req, res) => {
  const { userId } = req.params;
  const seller = sellersService.getSellerByUserId(userId);
  
  if (!seller) {
    return res.status(404).json({ error: 'Seller not found' });
  }
  
  res.json({
    success: true,
    seller: {
      userId: seller.userId,
      internalId: seller.internalId,
      email: seller.email,
      businessName: seller.businessName,
      connectedAt: seller.connectedAt,
      updatedAt: seller.updatedAt,
      active: seller.active,
      hasAccessToken: !!seller.accessToken,
    },
  });
});

/**
 * PUT /sellers/:userId
 * Actualiza información de un vendedor (no tokens)
 */
router.put('/:userId', (req, res) => {
  const { userId } = req.params;
  const { internalId, email, businessName } = req.body;
  
  const seller = sellersService.getSellerByUserId(userId);
  
  if (!seller) {
    return res.status(404).json({ error: 'Seller not found' });
  }
  
  const updatedSeller = sellersService.saveSeller({
    ...seller,
    internalId: internalId !== undefined ? internalId : seller.internalId,
    email: email !== undefined ? email : seller.email,
    businessName: businessName !== undefined ? businessName : seller.businessName,
  });
  
  res.json({
    success: true,
    seller: {
      userId: updatedSeller.userId,
      internalId: updatedSeller.internalId,
      email: updatedSeller.email,
      businessName: updatedSeller.businessName,
      active: updatedSeller.active,
    },
  });
});

/**
 * DELETE /sellers/:userId
 * Elimina un vendedor
 */
router.delete('/:userId', (req, res) => {
  const { userId } = req.params;
  
  const success = sellersService.deleteSeller(userId);
  
  if (success) {
    res.json({ success: true, message: 'Seller deleted' });
  } else {
    res.status(404).json({ error: 'Seller not found' });
  }
});

module.exports = router;
