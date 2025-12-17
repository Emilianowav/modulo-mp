const { MercadoPagoConfig } = require('mercadopago');
const config = require('../config');

/**
 * Servicio para interactuar con la API de Suscripciones de Mercado Pago
 * Usa la API de Preapproval (suscripciones)
 */

/**
 * Crea un plan de suscripción en Mercado Pago
 * @param {Object} planData - Datos del plan
 * @param {string} accessToken - Token del vendedor
 */
async function createPreapprovalPlan(planData, accessToken) {
  const response = await fetch('https://api.mercadopago.com/preapproval_plan', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      reason: planData.name,
      auto_recurring: {
        frequency: getFrequencyValue(planData.frequency),
        frequency_type: getFrequencyType(planData.frequency),
        transaction_amount: planData.amount,
        currency_id: planData.currency || 'ARS',
        free_trial: planData.trialDays ? {
          frequency: planData.trialDays,
          frequency_type: 'days',
        } : undefined,
      },
      back_url: planData.backUrl || config.frontendUrl,
    }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Error creating preapproval plan');
  }

  return response.json();
}

/**
 * Crea una suscripción (preapproval) para un usuario
 * @param {Object} subscriptionData - Datos de la suscripción
 * @param {string} accessToken - Token del vendedor
 */
async function createPreapproval(subscriptionData, accessToken) {
  const body = {
    preapproval_plan_id: subscriptionData.mpPlanId,
    reason: subscriptionData.reason,
    external_reference: subscriptionData.externalReference,
    payer_email: subscriptionData.payerEmail,
    auto_recurring: {
      frequency: getFrequencyValue(subscriptionData.frequency),
      frequency_type: getFrequencyType(subscriptionData.frequency),
      transaction_amount: subscriptionData.amount,
      currency_id: subscriptionData.currency || 'ARS',
    },
    back_url: subscriptionData.backUrl || config.frontendUrl,
    status: 'pending',
  };

  // Si hay plan de MP, usar ese
  if (subscriptionData.mpPlanId) {
    delete body.auto_recurring;
    delete body.reason;
  }

  const response = await fetch('https://api.mercadopago.com/preapproval', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Error creating preapproval');
  }

  return response.json();
}

/**
 * Obtiene una suscripción de MP
 * @param {string} preapprovalId - ID de la suscripción en MP
 * @param {string} accessToken - Token del vendedor
 */
async function getPreapproval(preapprovalId, accessToken) {
  const response = await fetch(`https://api.mercadopago.com/preapproval/${preapprovalId}`, {
    headers: {
      'Authorization': `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Error getting preapproval');
  }

  return response.json();
}

/**
 * Actualiza el estado de una suscripción
 * @param {string} preapprovalId - ID de la suscripción en MP
 * @param {string} status - Nuevo estado: 'authorized' | 'paused' | 'cancelled'
 * @param {string} accessToken - Token del vendedor
 */
async function updatePreapprovalStatus(preapprovalId, status, accessToken) {
  const response = await fetch(`https://api.mercadopago.com/preapproval/${preapprovalId}`, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ status }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Error updating preapproval');
  }

  return response.json();
}

/**
 * Busca suscripciones por email del pagador
 * @param {string} payerEmail - Email del pagador
 * @param {string} accessToken - Token del vendedor
 */
async function searchPreapprovals(payerEmail, accessToken) {
  const params = new URLSearchParams({ payer_email: payerEmail });
  
  const response = await fetch(`https://api.mercadopago.com/preapproval/search?${params}`, {
    headers: {
      'Authorization': `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Error searching preapprovals');
  }

  return response.json();
}

/**
 * Convierte frecuencia a valor numérico
 */
function getFrequencyValue(frequency) {
  switch (frequency) {
    case 'daily': return 1;
    case 'weekly': return 1;
    case 'monthly': return 1;
    case 'bimonthly': return 2;
    case 'quarterly': return 3;
    case 'biannual': return 6;
    case 'yearly': return 12;
    default: return 1;
  }
}

/**
 * Convierte frecuencia a tipo de MP
 */
function getFrequencyType(frequency) {
  switch (frequency) {
    case 'daily': return 'days';
    case 'weekly': return 'days';
    case 'monthly': return 'months';
    case 'bimonthly': return 'months';
    case 'quarterly': return 'months';
    case 'biannual': return 'months';
    case 'yearly': return 'months';
    default: return 'months';
  }
}

module.exports = {
  createPreapprovalPlan,
  createPreapproval,
  getPreapproval,
  updatePreapprovalStatus,
  searchPreapprovals,
};
