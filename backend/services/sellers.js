const fs = require('fs');
const path = require('path');

const SELLERS_FILE = path.join(__dirname, '..', 'data', 'sellers.json');

// Asegurar que existe el directorio data
const dataDir = path.dirname(SELLERS_FILE);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// Asegurar que existe el archivo
if (!fs.existsSync(SELLERS_FILE)) {
  fs.writeFileSync(SELLERS_FILE, JSON.stringify({ sellers: [] }, null, 2));
}

/**
 * Obtiene todos los vendedores conectados
 */
function getAllSellers() {
  try {
    const data = JSON.parse(fs.readFileSync(SELLERS_FILE, 'utf8'));
    return data.sellers || [];
  } catch (err) {
    console.error('Error leyendo sellers:', err.message);
    return [];
  }
}

/**
 * Obtiene un vendedor por su User ID de Mercado Pago
 * @param {string} userId - User ID de MP
 */
function getSellerByUserId(userId) {
  const sellers = getAllSellers();
  return sellers.find(s => s.userId === userId) || null;
}

/**
 * Obtiene un vendedor por su ID interno (de tu sistema)
 * @param {string} internalId - ID interno del vendedor en tu sistema
 */
function getSellerByInternalId(internalId) {
  const sellers = getAllSellers();
  return sellers.find(s => s.internalId === internalId) || null;
}

/**
 * Guarda o actualiza un vendedor
 * @param {Object} sellerData - Datos del vendedor
 */
function saveSeller(sellerData) {
  const sellers = getAllSellers();
  const existingIndex = sellers.findIndex(s => s.userId === sellerData.userId);
  
  const seller = {
    userId: sellerData.userId,
    accessToken: sellerData.accessToken,
    refreshToken: sellerData.refreshToken,
    publicKey: sellerData.publicKey,
    expiresIn: sellerData.expiresIn,
    internalId: sellerData.internalId || null,
    email: sellerData.email || null,
    businessName: sellerData.businessName || null,
    connectedAt: sellerData.connectedAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    active: true,
  };
  
  if (existingIndex >= 0) {
    sellers[existingIndex] = { ...sellers[existingIndex], ...seller };
  } else {
    sellers.push(seller);
  }
  
  fs.writeFileSync(SELLERS_FILE, JSON.stringify({ sellers }, null, 2));
  return seller;
}

/**
 * Actualiza los tokens de un vendedor
 * @param {string} userId - User ID de MP
 * @param {Object} tokens - Nuevos tokens
 */
function updateSellerTokens(userId, tokens) {
  const sellers = getAllSellers();
  const index = sellers.findIndex(s => s.userId === userId);
  
  if (index >= 0) {
    sellers[index].accessToken = tokens.accessToken;
    sellers[index].refreshToken = tokens.refreshToken || sellers[index].refreshToken;
    sellers[index].expiresIn = tokens.expiresIn;
    sellers[index].updatedAt = new Date().toISOString();
    
    fs.writeFileSync(SELLERS_FILE, JSON.stringify({ sellers }, null, 2));
    return sellers[index];
  }
  
  return null;
}

/**
 * Desactiva un vendedor (desconecta)
 * @param {string} userId - User ID de MP
 */
function deactivateSeller(userId) {
  const sellers = getAllSellers();
  const index = sellers.findIndex(s => s.userId === userId);
  
  if (index >= 0) {
    sellers[index].active = false;
    sellers[index].updatedAt = new Date().toISOString();
    
    fs.writeFileSync(SELLERS_FILE, JSON.stringify({ sellers }, null, 2));
    return true;
  }
  
  return false;
}

/**
 * Elimina un vendedor
 * @param {string} userId - User ID de MP
 */
function deleteSeller(userId) {
  const sellers = getAllSellers();
  const filtered = sellers.filter(s => s.userId !== userId);
  
  if (filtered.length !== sellers.length) {
    fs.writeFileSync(SELLERS_FILE, JSON.stringify({ sellers: filtered }, null, 2));
    return true;
  }
  
  return false;
}

module.exports = {
  getAllSellers,
  getSellerByUserId,
  getSellerByInternalId,
  saveSeller,
  updateSellerTokens,
  deactivateSeller,
  deleteSeller,
};
