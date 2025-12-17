const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const PRODUCTS_FILE = path.join(__dirname, '..', 'data', 'products.json');

// Asegurar que existe el directorio data
const dataDir = path.dirname(PRODUCTS_FILE);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// Asegurar que existe el archivo
if (!fs.existsSync(PRODUCTS_FILE)) {
  fs.writeFileSync(PRODUCTS_FILE, JSON.stringify({ products: [] }, null, 2));
}

/**
 * Obtiene todos los productos
 */
function getAllProducts() {
  try {
    const data = JSON.parse(fs.readFileSync(PRODUCTS_FILE, 'utf8'));
    return data.products || [];
  } catch (err) {
    console.error('Error leyendo products:', err.message);
    return [];
  }
}

/**
 * Obtiene productos de un vendedor específico
 * @param {string} sellerId - userId de MP del vendedor
 */
function getProductsBySeller(sellerId) {
  const products = getAllProducts();
  return products.filter(p => p.sellerId === sellerId && p.active);
}

/**
 * Obtiene un producto por su ID
 * @param {string} productId - ID del producto
 */
function getProductById(productId) {
  const products = getAllProducts();
  return products.find(p => p.id === productId) || null;
}

/**
 * Crea un nuevo producto
 * @param {Object} productData - Datos del producto
 */
function createProduct(productData) {
  const products = getAllProducts();
  
  const product = {
    id: uuidv4(),
    sellerId: productData.sellerId,
    title: productData.title,
    description: productData.description || '',
    unitPrice: productData.unitPrice,
    currency: productData.currency || 'ARS',
    // Configuración de precios
    priceType: productData.priceType || 'fixed', // 'fixed' | 'variable' | 'minimum'
    minPrice: productData.minPrice || null,
    maxPrice: productData.maxPrice || null,
    // Configuración de cantidad
    allowQuantity: productData.allowQuantity !== false,
    maxQuantity: productData.maxQuantity || null,
    // Metadata
    imageUrl: productData.imageUrl || null,
    category: productData.category || null,
    metadata: productData.metadata || {},
    // Estado
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  
  products.push(product);
  fs.writeFileSync(PRODUCTS_FILE, JSON.stringify({ products }, null, 2));
  
  return product;
}

/**
 * Actualiza un producto
 * @param {string} productId - ID del producto
 * @param {Object} updates - Campos a actualizar
 */
function updateProduct(productId, updates) {
  const products = getAllProducts();
  const index = products.findIndex(p => p.id === productId);
  
  if (index === -1) return null;
  
  // No permitir cambiar sellerId ni id
  delete updates.sellerId;
  delete updates.id;
  delete updates.createdAt;
  
  products[index] = {
    ...products[index],
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  
  fs.writeFileSync(PRODUCTS_FILE, JSON.stringify({ products }, null, 2));
  return products[index];
}

/**
 * Elimina (desactiva) un producto
 * @param {string} productId - ID del producto
 */
function deleteProduct(productId) {
  const products = getAllProducts();
  const index = products.findIndex(p => p.id === productId);
  
  if (index === -1) return false;
  
  products[index].active = false;
  products[index].updatedAt = new Date().toISOString();
  
  fs.writeFileSync(PRODUCTS_FILE, JSON.stringify({ products }, null, 2));
  return true;
}

/**
 * Valida el precio según la configuración del producto
 * @param {Object} product - Producto
 * @param {number} requestedPrice - Precio solicitado
 */
function validatePrice(product, requestedPrice) {
  switch (product.priceType) {
    case 'fixed':
      // Solo se puede usar el precio fijo
      return { valid: true, price: product.unitPrice };
      
    case 'variable':
      // El cliente puede elegir cualquier precio dentro del rango
      if (product.minPrice && requestedPrice < product.minPrice) {
        return { valid: false, error: `Precio mínimo: ${product.minPrice}` };
      }
      if (product.maxPrice && requestedPrice > product.maxPrice) {
        return { valid: false, error: `Precio máximo: ${product.maxPrice}` };
      }
      return { valid: true, price: requestedPrice };
      
    case 'minimum':
      // El cliente puede pagar el precio base o más (donaciones, propinas)
      if (requestedPrice < product.unitPrice) {
        return { valid: false, error: `Precio mínimo: ${product.unitPrice}` };
      }
      return { valid: true, price: requestedPrice };
      
    default:
      return { valid: true, price: product.unitPrice };
  }
}

module.exports = {
  getAllProducts,
  getProductsBySeller,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  validatePrice,
};
