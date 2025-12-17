const express = require('express');
const router = express.Router();
const productsService = require('../services/products');
const sellersService = require('../services/sellers');

/**
 * GET /products
 * Lista todos los productos (opcionalmente filtrados por vendedor)
 * Query: ?sellerId=xxx
 */
router.get('/', (req, res) => {
  const { sellerId } = req.query;
  
  let products;
  if (sellerId) {
    products = productsService.getProductsBySeller(sellerId);
  } else {
    products = productsService.getAllProducts().filter(p => p.active);
  }
  
  res.json({
    success: true,
    count: products.length,
    products,
  });
});

/**
 * GET /products/:productId
 * Obtiene un producto por ID
 */
router.get('/:productId', (req, res) => {
  const { productId } = req.params;
  const product = productsService.getProductById(productId);
  
  if (!product) {
    return res.status(404).json({ error: 'Producto no encontrado' });
  }
  
  res.json({ success: true, product });
});

/**
 * POST /products
 * Crea un nuevo producto
 * Body: {
 *   sellerId: string (requerido),
 *   title: string (requerido),
 *   unitPrice: number (requerido),
 *   description?: string,
 *   priceType?: 'fixed' | 'variable' | 'minimum',
 *   minPrice?: number,
 *   maxPrice?: number,
 *   allowQuantity?: boolean,
 *   maxQuantity?: number,
 *   imageUrl?: string,
 *   category?: string,
 *   metadata?: object
 * }
 */
router.post('/', (req, res) => {
  const { sellerId, title, unitPrice } = req.body;
  
  if (!sellerId) {
    return res.status(400).json({ error: 'sellerId es requerido' });
  }
  
  if (!title) {
    return res.status(400).json({ error: 'title es requerido' });
  }
  
  if (!unitPrice || unitPrice <= 0) {
    return res.status(400).json({ error: 'unitPrice debe ser mayor a 0' });
  }
  
  // Verificar que el vendedor existe
  const seller = sellersService.getSellerByUserId(sellerId);
  if (!seller) {
    return res.status(404).json({ error: 'Vendedor no encontrado. Debe conectar su cuenta de MP primero.' });
  }
  
  const product = productsService.createProduct(req.body);
  
  res.status(201).json({
    success: true,
    product,
  });
});

/**
 * PUT /products/:productId
 * Actualiza un producto
 */
router.put('/:productId', (req, res) => {
  const { productId } = req.params;
  
  const product = productsService.updateProduct(productId, req.body);
  
  if (!product) {
    return res.status(404).json({ error: 'Producto no encontrado' });
  }
  
  res.json({ success: true, product });
});

/**
 * DELETE /products/:productId
 * Elimina (desactiva) un producto
 */
router.delete('/:productId', (req, res) => {
  const { productId } = req.params;
  
  const success = productsService.deleteProduct(productId);
  
  if (!success) {
    return res.status(404).json({ error: 'Producto no encontrado' });
  }
  
  res.json({ success: true, message: 'Producto eliminado' });
});

module.exports = router;
