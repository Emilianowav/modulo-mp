const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const PLANS_FILE = path.join(__dirname, '..', 'data', 'subscription-plans.json');
const SUBSCRIPTIONS_FILE = path.join(__dirname, '..', 'data', 'subscriptions.json');

// Asegurar que existe el directorio data
const dataDir = path.dirname(PLANS_FILE);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// Asegurar que existen los archivos
if (!fs.existsSync(PLANS_FILE)) {
  fs.writeFileSync(PLANS_FILE, JSON.stringify({ plans: [] }, null, 2));
}
if (!fs.existsSync(SUBSCRIPTIONS_FILE)) {
  fs.writeFileSync(SUBSCRIPTIONS_FILE, JSON.stringify({ subscriptions: [] }, null, 2));
}

// ============================================
// PLANES DE SUSCRIPCIÓN
// ============================================

/**
 * Obtiene todos los planes
 */
function getAllPlans() {
  try {
    const data = JSON.parse(fs.readFileSync(PLANS_FILE, 'utf8'));
    return data.plans || [];
  } catch (err) {
    console.error('Error leyendo plans:', err.message);
    return [];
  }
}

/**
 * Obtiene planes de un vendedor
 */
function getPlansBySeller(sellerId) {
  const plans = getAllPlans();
  return plans.filter(p => p.sellerId === sellerId && p.active);
}

/**
 * Obtiene un plan por ID
 */
function getPlanById(planId) {
  const plans = getAllPlans();
  return plans.find(p => p.id === planId) || null;
}

/**
 * Crea un nuevo plan de suscripción
 * @param {Object} planData
 * @param {string} planData.sellerId - ID del vendedor
 * @param {string} planData.name - Nombre del plan
 * @param {number} planData.amount - Monto por período
 * @param {string} planData.frequency - 'monthly' | 'yearly' | 'weekly' | 'daily'
 * @param {number} planData.frequencyValue - Cada cuántos períodos (ej: 1 = cada mes, 2 = cada 2 meses)
 * @param {string} planData.description - Descripción
 * @param {number} planData.trialDays - Días de prueba gratis
 * @param {Array} planData.features - Lista de características
 */
function createPlan(planData) {
  const plans = getAllPlans();
  
  const plan = {
    id: uuidv4(),
    sellerId: planData.sellerId,
    // Info del plan
    name: planData.name,
    description: planData.description || '',
    features: planData.features || [],
    // Precio
    amount: planData.amount,
    currency: planData.currency || 'ARS',
    // Frecuencia
    frequency: planData.frequency || 'monthly', // monthly, yearly, weekly, daily
    frequencyValue: planData.frequencyValue || 1,
    // Trial
    trialDays: planData.trialDays || 0,
    // Límites
    maxSubscribers: planData.maxSubscribers || null,
    // MP Preapproval Plan ID (se llena cuando se crea en MP)
    mpPlanId: null,
    // Estado
    active: true,
    subscriberCount: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  
  plans.push(plan);
  fs.writeFileSync(PLANS_FILE, JSON.stringify({ plans }, null, 2));
  
  return plan;
}

/**
 * Actualiza un plan
 */
function updatePlan(planId, updates) {
  const plans = getAllPlans();
  const index = plans.findIndex(p => p.id === planId);
  
  if (index === -1) return null;
  
  delete updates.id;
  delete updates.sellerId;
  delete updates.createdAt;
  delete updates.subscriberCount;
  
  plans[index] = {
    ...plans[index],
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  
  fs.writeFileSync(PLANS_FILE, JSON.stringify({ plans }, null, 2));
  return plans[index];
}

/**
 * Actualiza el MP Plan ID
 */
function updatePlanMpId(planId, mpPlanId) {
  const plans = getAllPlans();
  const index = plans.findIndex(p => p.id === planId);
  
  if (index === -1) return null;
  
  plans[index].mpPlanId = mpPlanId;
  plans[index].updatedAt = new Date().toISOString();
  
  fs.writeFileSync(PLANS_FILE, JSON.stringify({ plans }, null, 2));
  return plans[index];
}

/**
 * Incrementa el contador de suscriptores
 */
function incrementPlanSubscribers(planId) {
  const plans = getAllPlans();
  const index = plans.findIndex(p => p.id === planId);
  
  if (index === -1) return null;
  
  plans[index].subscriberCount += 1;
  plans[index].updatedAt = new Date().toISOString();
  
  fs.writeFileSync(PLANS_FILE, JSON.stringify({ plans }, null, 2));
  return plans[index];
}

/**
 * Desactiva un plan
 */
function deactivatePlan(planId) {
  const plans = getAllPlans();
  const index = plans.findIndex(p => p.id === planId);
  
  if (index === -1) return false;
  
  plans[index].active = false;
  plans[index].updatedAt = new Date().toISOString();
  
  fs.writeFileSync(PLANS_FILE, JSON.stringify({ plans }, null, 2));
  return true;
}

// ============================================
// SUSCRIPCIONES
// ============================================

/**
 * Obtiene todas las suscripciones
 */
function getAllSubscriptions() {
  try {
    const data = JSON.parse(fs.readFileSync(SUBSCRIPTIONS_FILE, 'utf8'));
    return data.subscriptions || [];
  } catch (err) {
    console.error('Error leyendo subscriptions:', err.message);
    return [];
  }
}

/**
 * Obtiene suscripciones de un vendedor
 */
function getSubscriptionsBySeller(sellerId) {
  const subscriptions = getAllSubscriptions();
  return subscriptions.filter(s => s.sellerId === sellerId);
}

/**
 * Obtiene suscripciones de un plan
 */
function getSubscriptionsByPlan(planId) {
  const subscriptions = getAllSubscriptions();
  return subscriptions.filter(s => s.planId === planId);
}

/**
 * Obtiene suscripciones de un suscriptor (por email)
 */
function getSubscriptionsByEmail(email) {
  const subscriptions = getAllSubscriptions();
  return subscriptions.filter(s => s.payerEmail === email);
}

/**
 * Obtiene una suscripción por ID
 */
function getSubscriptionById(subscriptionId) {
  const subscriptions = getAllSubscriptions();
  return subscriptions.find(s => s.id === subscriptionId) || null;
}

/**
 * Obtiene una suscripción por MP Preapproval ID
 */
function getSubscriptionByMpId(mpSubscriptionId) {
  const subscriptions = getAllSubscriptions();
  return subscriptions.find(s => s.mpSubscriptionId === mpSubscriptionId) || null;
}

/**
 * Crea una nueva suscripción
 */
function createSubscription(subscriptionData) {
  const subscriptions = getAllSubscriptions();
  
  const subscription = {
    id: uuidv4(),
    planId: subscriptionData.planId,
    sellerId: subscriptionData.sellerId,
    // Suscriptor
    payerEmail: subscriptionData.payerEmail,
    payerName: subscriptionData.payerName || null,
    payerId: subscriptionData.payerId || null,
    // MP IDs
    mpSubscriptionId: subscriptionData.mpSubscriptionId || null,
    mpPlanId: subscriptionData.mpPlanId || null,
    // Estado
    status: subscriptionData.status || 'pending', // pending, authorized, paused, cancelled
    // Fechas
    startDate: subscriptionData.startDate || null,
    endDate: subscriptionData.endDate || null,
    nextPaymentDate: subscriptionData.nextPaymentDate || null,
    // Metadata
    externalReference: subscriptionData.externalReference || null,
    metadata: subscriptionData.metadata || {},
    // Timestamps
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  
  subscriptions.push(subscription);
  fs.writeFileSync(SUBSCRIPTIONS_FILE, JSON.stringify({ subscriptions }, null, 2));
  
  return subscription;
}

/**
 * Actualiza una suscripción
 */
function updateSubscription(subscriptionId, updates) {
  const subscriptions = getAllSubscriptions();
  const index = subscriptions.findIndex(s => s.id === subscriptionId);
  
  if (index === -1) return null;
  
  delete updates.id;
  delete updates.planId;
  delete updates.sellerId;
  delete updates.createdAt;
  
  subscriptions[index] = {
    ...subscriptions[index],
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  
  fs.writeFileSync(SUBSCRIPTIONS_FILE, JSON.stringify({ subscriptions }, null, 2));
  return subscriptions[index];
}

/**
 * Actualiza el estado de una suscripción por MP ID
 */
function updateSubscriptionByMpId(mpSubscriptionId, updates) {
  const subscriptions = getAllSubscriptions();
  const index = subscriptions.findIndex(s => s.mpSubscriptionId === mpSubscriptionId);
  
  if (index === -1) return null;
  
  subscriptions[index] = {
    ...subscriptions[index],
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  
  fs.writeFileSync(SUBSCRIPTIONS_FILE, JSON.stringify({ subscriptions }, null, 2));
  return subscriptions[index];
}

module.exports = {
  // Plans
  getAllPlans,
  getPlansBySeller,
  getPlanById,
  createPlan,
  updatePlan,
  updatePlanMpId,
  incrementPlanSubscribers,
  deactivatePlan,
  // Subscriptions
  getAllSubscriptions,
  getSubscriptionsBySeller,
  getSubscriptionsByPlan,
  getSubscriptionsByEmail,
  getSubscriptionById,
  getSubscriptionByMpId,
  createSubscription,
  updateSubscription,
  updateSubscriptionByMpId,
};
