const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const LINKS_FILE = path.join(__dirname, '..', 'data', 'payment-links.json');

// Asegurar que existe el directorio data
const dataDir = path.dirname(LINKS_FILE);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// Asegurar que existe el archivo
if (!fs.existsSync(LINKS_FILE)) {
  fs.writeFileSync(LINKS_FILE, JSON.stringify({ links: [] }, null, 2));
}

/**
 * Obtiene todos los links de pago
 */
function getAllLinks() {
  try {
    const data = JSON.parse(fs.readFileSync(LINKS_FILE, 'utf8'));
    return data.links || [];
  } catch (err) {
    console.error('Error leyendo payment-links:', err.message);
    return [];
  }
}

/**
 * Obtiene links de un vendedor específico
 * @param {string} sellerId - userId de MP del vendedor
 */
function getLinksBySeller(sellerId) {
  const links = getAllLinks();
  return links.filter(l => l.sellerId === sellerId);
}

/**
 * Obtiene un link por su ID o slug
 * @param {string} identifier - ID o slug del link
 */
function getLinkByIdOrSlug(identifier) {
  const links = getAllLinks();
  return links.find(l => l.id === identifier || l.slug === identifier) || null;
}

/**
 * Crea un nuevo link de pago
 * @param {Object} linkData - Datos del link
 */
function createPaymentLink(linkData) {
  const links = getAllLinks();
  
  // Generar slug único si no se proporciona
  let slug = linkData.slug || generateSlug(linkData.title);
  
  // Asegurar que el slug sea único
  let slugSuffix = 1;
  const originalSlug = slug;
  while (links.some(l => l.slug === slug)) {
    slug = `${originalSlug}-${slugSuffix}`;
    slugSuffix++;
  }
  
  const link = {
    id: uuidv4(),
    slug: slug,
    sellerId: linkData.sellerId,
    // Información del producto/servicio
    title: linkData.title,
    description: linkData.description || '',
    imageUrl: linkData.imageUrl || null,
    // Configuración de precios
    priceType: linkData.priceType || 'fixed', // 'fixed' | 'variable' | 'minimum' | 'customer_chooses'
    unitPrice: linkData.unitPrice || null,
    minPrice: linkData.minPrice || null,
    maxPrice: linkData.maxPrice || null,
    suggestedPrices: linkData.suggestedPrices || [], // [100, 500, 1000] para donaciones
    currency: linkData.currency || 'ARS',
    // Configuración de cantidad
    allowQuantity: linkData.allowQuantity || false,
    maxQuantity: linkData.maxQuantity || 10,
    // Configuración de datos del comprador
    collectEmail: linkData.collectEmail !== false,
    collectPhone: linkData.collectPhone || false,
    collectAddress: linkData.collectAddress || false,
    customFields: linkData.customFields || [], // [{name, label, required, type}]
    // Límites
    maxUses: linkData.maxUses || null, // null = ilimitado
    expiresAt: linkData.expiresAt || null,
    // URLs de retorno
    successUrl: linkData.successUrl || null,
    // Metadata
    metadata: linkData.metadata || {},
    // Estadísticas
    totalUses: 0,
    totalAmount: 0,
    // Estado
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  
  links.push(link);
  fs.writeFileSync(LINKS_FILE, JSON.stringify({ links }, null, 2));
  
  return link;
}

/**
 * Actualiza un link de pago
 * @param {string} linkId - ID del link
 * @param {Object} updates - Campos a actualizar
 */
function updatePaymentLink(linkId, updates) {
  const links = getAllLinks();
  const index = links.findIndex(l => l.id === linkId);
  
  if (index === -1) return null;
  
  // No permitir cambiar ciertos campos
  delete updates.sellerId;
  delete updates.id;
  delete updates.createdAt;
  delete updates.totalUses;
  delete updates.totalAmount;
  
  links[index] = {
    ...links[index],
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  
  fs.writeFileSync(LINKS_FILE, JSON.stringify({ links }, null, 2));
  return links[index];
}

/**
 * Incrementa las estadísticas de uso de un link
 * @param {string} linkId - ID del link
 * @param {number} amount - Monto del pago
 */
function incrementLinkUsage(linkId, amount) {
  const links = getAllLinks();
  const index = links.findIndex(l => l.id === linkId);
  
  if (index === -1) return null;
  
  links[index].totalUses += 1;
  links[index].totalAmount += amount;
  links[index].updatedAt = new Date().toISOString();
  
  fs.writeFileSync(LINKS_FILE, JSON.stringify({ links }, null, 2));
  return links[index];
}

/**
 * Desactiva un link de pago
 * @param {string} linkId - ID del link
 */
function deactivateLink(linkId) {
  const links = getAllLinks();
  const index = links.findIndex(l => l.id === linkId);
  
  if (index === -1) return false;
  
  links[index].active = false;
  links[index].updatedAt = new Date().toISOString();
  
  fs.writeFileSync(LINKS_FILE, JSON.stringify({ links }, null, 2));
  return true;
}

/**
 * Valida si un link puede ser usado
 * @param {Object} link - Link de pago
 */
function validateLinkUsability(link) {
  if (!link.active) {
    return { valid: false, error: 'Este link de pago está desactivado' };
  }
  
  if (link.maxUses && link.totalUses >= link.maxUses) {
    return { valid: false, error: 'Este link de pago ha alcanzado su límite de usos' };
  }
  
  if (link.expiresAt && new Date(link.expiresAt) < new Date()) {
    return { valid: false, error: 'Este link de pago ha expirado' };
  }
  
  return { valid: true };
}

/**
 * Valida el precio según la configuración del link
 * @param {Object} link - Link de pago
 * @param {number} requestedPrice - Precio solicitado
 */
function validateLinkPrice(link, requestedPrice) {
  switch (link.priceType) {
    case 'fixed':
      return { valid: true, price: link.unitPrice };
      
    case 'variable':
    case 'customer_chooses':
      if (link.minPrice && requestedPrice < link.minPrice) {
        return { valid: false, error: `El monto mínimo es $${link.minPrice}` };
      }
      if (link.maxPrice && requestedPrice > link.maxPrice) {
        return { valid: false, error: `El monto máximo es $${link.maxPrice}` };
      }
      if (!requestedPrice || requestedPrice <= 0) {
        return { valid: false, error: 'Debe ingresar un monto válido' };
      }
      return { valid: true, price: requestedPrice };
      
    case 'minimum':
      if (requestedPrice < link.unitPrice) {
        return { valid: false, error: `El monto mínimo es $${link.unitPrice}` };
      }
      return { valid: true, price: requestedPrice };
      
    default:
      return { valid: true, price: link.unitPrice };
  }
}

/**
 * Genera un slug a partir de un título
 */
function generateSlug(title) {
  return title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Remover acentos
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .substring(0, 50);
}

module.exports = {
  getAllLinks,
  getLinksBySeller,
  getLinkByIdOrSlug,
  createPaymentLink,
  updatePaymentLink,
  incrementLinkUsage,
  deactivateLink,
  validateLinkUsability,
  validateLinkPrice,
};
