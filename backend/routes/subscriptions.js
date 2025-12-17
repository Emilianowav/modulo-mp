const express = require('express');
const router = express.Router();
const config = require('../config');
const subscriptionsService = require('../services/subscriptions');
const mpSubscriptions = require('../services/mpSubscriptions');
const sellersService = require('../services/sellers');

// ============================================
// PLANES DE SUSCRIPCIÓN
// ============================================

/**
 * GET /subscriptions/plans
 * Lista todos los planes (opcionalmente filtrados por vendedor)
 * Query: ?sellerId=xxx
 */
router.get('/plans', (req, res) => {
  const { sellerId } = req.query;
  
  let plans;
  if (sellerId) {
    plans = subscriptionsService.getPlansBySeller(sellerId);
  } else {
    plans = subscriptionsService.getAllPlans().filter(p => p.active);
  }
  
  res.json({
    success: true,
    count: plans.length,
    plans,
  });
});

/**
 * GET /subscriptions/plans/:planId
 * Obtiene un plan por ID
 */
router.get('/plans/:planId', (req, res) => {
  const { planId } = req.params;
  const plan = subscriptionsService.getPlanById(planId);
  
  if (!plan) {
    return res.status(404).json({ error: 'Plan no encontrado' });
  }
  
  res.json({ success: true, plan });
});

/**
 * POST /subscriptions/plans
 * Crea un nuevo plan de suscripción
 * Body: {
 *   sellerId: string (requerido),
 *   name: string (requerido),
 *   amount: number (requerido),
 *   frequency: 'monthly' | 'yearly' | 'weekly' | 'daily' | 'bimonthly' | 'quarterly',
 *   frequencyValue?: number,
 *   description?: string,
 *   features?: string[],
 *   trialDays?: number,
 *   maxSubscribers?: number,
 *   createInMp?: boolean (si true, crea el plan también en MP)
 * }
 */
router.post('/plans', async (req, res) => {
  const { sellerId, name, amount, createInMp } = req.body;
  
  if (!sellerId) {
    return res.status(400).json({ error: 'sellerId es requerido' });
  }
  
  if (!name) {
    return res.status(400).json({ error: 'name es requerido' });
  }
  
  if (!amount || amount <= 0) {
    return res.status(400).json({ error: 'amount debe ser mayor a 0' });
  }
  
  // Verificar vendedor
  const seller = sellersService.getSellerByUserId(sellerId);
  if (!seller) {
    return res.status(404).json({ error: 'Vendedor no encontrado' });
  }
  
  if (!seller.active) {
    return res.status(400).json({ error: 'El vendedor está desconectado' });
  }
  
  try {
    // Crear plan local
    const plan = subscriptionsService.createPlan(req.body);
    
    // Si se solicita, crear también en MP
    if (createInMp && seller.accessToken) {
      try {
        const mpPlan = await mpSubscriptions.createPreapprovalPlan({
          ...req.body,
          backUrl: req.body.backUrl || config.frontendUrl,
        }, seller.accessToken);
        
        // Actualizar con el ID de MP
        subscriptionsService.updatePlanMpId(plan.id, mpPlan.id);
        plan.mpPlanId = mpPlan.id;
      } catch (mpErr) {
        console.error('Error creando plan en MP:', mpErr.message);
        // El plan local se creó, pero no en MP
        plan.mpError = mpErr.message;
      }
    }
    
    res.status(201).json({
      success: true,
      plan,
    });
    
  } catch (err) {
    console.error('Error creando plan:', err.message);
    res.status(500).json({ error: err.message });
  }
});

/**
 * PUT /subscriptions/plans/:planId
 * Actualiza un plan
 */
router.put('/plans/:planId', (req, res) => {
  const { planId } = req.params;
  
  const plan = subscriptionsService.updatePlan(planId, req.body);
  
  if (!plan) {
    return res.status(404).json({ error: 'Plan no encontrado' });
  }
  
  res.json({ success: true, plan });
});

/**
 * DELETE /subscriptions/plans/:planId
 * Desactiva un plan
 */
router.delete('/plans/:planId', (req, res) => {
  const { planId } = req.params;
  
  const success = subscriptionsService.deactivatePlan(planId);
  
  if (!success) {
    return res.status(404).json({ error: 'Plan no encontrado' });
  }
  
  res.json({ success: true, message: 'Plan desactivado' });
});

// ============================================
// SUSCRIPCIONES
// ============================================

/**
 * GET /subscriptions
 * Lista suscripciones
 * Query: ?sellerId=xxx | ?planId=xxx | ?email=xxx
 */
router.get('/', (req, res) => {
  const { sellerId, planId, email } = req.query;
  
  let subscriptions;
  if (sellerId) {
    subscriptions = subscriptionsService.getSubscriptionsBySeller(sellerId);
  } else if (planId) {
    subscriptions = subscriptionsService.getSubscriptionsByPlan(planId);
  } else if (email) {
    subscriptions = subscriptionsService.getSubscriptionsByEmail(email);
  } else {
    subscriptions = subscriptionsService.getAllSubscriptions();
  }
  
  res.json({
    success: true,
    count: subscriptions.length,
    subscriptions,
  });
});

/**
 * GET /subscriptions/:subscriptionId
 * Obtiene una suscripción por ID
 */
router.get('/:subscriptionId', (req, res) => {
  const { subscriptionId } = req.params;
  const subscription = subscriptionsService.getSubscriptionById(subscriptionId);
  
  if (!subscription) {
    return res.status(404).json({ error: 'Suscripción no encontrada' });
  }
  
  res.json({ success: true, subscription });
});

/**
 * POST /subscriptions/subscribe
 * Crea una nueva suscripción y retorna el link de pago
 * Body: {
 *   planId: string (requerido),
 *   payerEmail: string (requerido),
 *   payerName?: string,
 *   externalReference?: string,
 *   backUrl?: string,
 *   metadata?: object
 * }
 */
router.post('/subscribe', async (req, res) => {
  const { planId, payerEmail, payerName, externalReference, backUrl, metadata } = req.body;
  
  if (!planId) {
    return res.status(400).json({ error: 'planId es requerido' });
  }
  
  if (!payerEmail) {
    return res.status(400).json({ error: 'payerEmail es requerido' });
  }
  
  // Obtener plan
  const plan = subscriptionsService.getPlanById(planId);
  if (!plan) {
    return res.status(404).json({ error: 'Plan no encontrado' });
  }
  
  if (!plan.active) {
    return res.status(400).json({ error: 'Este plan no está disponible' });
  }
  
  // Verificar límite de suscriptores
  if (plan.maxSubscribers && plan.subscriberCount >= plan.maxSubscribers) {
    return res.status(400).json({ error: 'Este plan ha alcanzado el límite de suscriptores' });
  }
  
  // Obtener vendedor
  const seller = sellersService.getSellerByUserId(plan.sellerId);
  if (!seller || !seller.active) {
    return res.status(400).json({ error: 'El vendedor no está disponible' });
  }
  
  try {
    const extRef = externalReference || `SUB-${plan.id}-${Date.now()}`;
    
    // Crear suscripción en MP
    const mpSubscription = await mpSubscriptions.createPreapproval({
      mpPlanId: plan.mpPlanId,
      reason: plan.name,
      payerEmail,
      amount: plan.amount,
      currency: plan.currency,
      frequency: plan.frequency,
      externalReference: extRef,
      backUrl: backUrl || config.frontendUrl,
    }, seller.accessToken);
    
    // Crear suscripción local
    const subscription = subscriptionsService.createSubscription({
      planId: plan.id,
      sellerId: plan.sellerId,
      payerEmail,
      payerName,
      mpSubscriptionId: mpSubscription.id,
      mpPlanId: plan.mpPlanId,
      status: mpSubscription.status,
      startDate: mpSubscription.date_created,
      externalReference: extRef,
      metadata,
    });
    
    // Incrementar contador de suscriptores
    subscriptionsService.incrementPlanSubscribers(plan.id);
    
    res.status(201).json({
      success: true,
      subscription: {
        id: subscription.id,
        status: subscription.status,
        externalReference: subscription.externalReference,
      },
      checkout: {
        initPoint: mpSubscription.init_point,
        mpSubscriptionId: mpSubscription.id,
      },
    });
    
  } catch (err) {
    console.error('Error creando suscripción:', err.message);
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /subscriptions/:subscriptionId/pause
 * Pausa una suscripción
 */
router.post('/:subscriptionId/pause', async (req, res) => {
  const { subscriptionId } = req.params;
  
  const subscription = subscriptionsService.getSubscriptionById(subscriptionId);
  if (!subscription) {
    return res.status(404).json({ error: 'Suscripción no encontrada' });
  }
  
  const seller = sellersService.getSellerByUserId(subscription.sellerId);
  if (!seller) {
    return res.status(400).json({ error: 'Vendedor no encontrado' });
  }
  
  try {
    if (subscription.mpSubscriptionId) {
      await mpSubscriptions.updatePreapprovalStatus(
        subscription.mpSubscriptionId,
        'paused',
        seller.accessToken
      );
    }
    
    subscriptionsService.updateSubscription(subscriptionId, { status: 'paused' });
    
    res.json({ success: true, message: 'Suscripción pausada' });
    
  } catch (err) {
    console.error('Error pausando suscripción:', err.message);
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /subscriptions/:subscriptionId/resume
 * Reanuda una suscripción pausada
 */
router.post('/:subscriptionId/resume', async (req, res) => {
  const { subscriptionId } = req.params;
  
  const subscription = subscriptionsService.getSubscriptionById(subscriptionId);
  if (!subscription) {
    return res.status(404).json({ error: 'Suscripción no encontrada' });
  }
  
  const seller = sellersService.getSellerByUserId(subscription.sellerId);
  if (!seller) {
    return res.status(400).json({ error: 'Vendedor no encontrado' });
  }
  
  try {
    if (subscription.mpSubscriptionId) {
      await mpSubscriptions.updatePreapprovalStatus(
        subscription.mpSubscriptionId,
        'authorized',
        seller.accessToken
      );
    }
    
    subscriptionsService.updateSubscription(subscriptionId, { status: 'authorized' });
    
    res.json({ success: true, message: 'Suscripción reanudada' });
    
  } catch (err) {
    console.error('Error reanudando suscripción:', err.message);
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /subscriptions/:subscriptionId/cancel
 * Cancela una suscripción
 */
router.post('/:subscriptionId/cancel', async (req, res) => {
  const { subscriptionId } = req.params;
  
  const subscription = subscriptionsService.getSubscriptionById(subscriptionId);
  if (!subscription) {
    return res.status(404).json({ error: 'Suscripción no encontrada' });
  }
  
  const seller = sellersService.getSellerByUserId(subscription.sellerId);
  if (!seller) {
    return res.status(400).json({ error: 'Vendedor no encontrado' });
  }
  
  try {
    if (subscription.mpSubscriptionId) {
      await mpSubscriptions.updatePreapprovalStatus(
        subscription.mpSubscriptionId,
        'cancelled',
        seller.accessToken
      );
    }
    
    subscriptionsService.updateSubscription(subscriptionId, { 
      status: 'cancelled',
      endDate: new Date().toISOString(),
    });
    
    res.json({ success: true, message: 'Suscripción cancelada' });
    
  } catch (err) {
    console.error('Error cancelando suscripción:', err.message);
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /subscriptions/:subscriptionId/sync
 * Sincroniza el estado de una suscripción con MP
 */
router.post('/:subscriptionId/sync', async (req, res) => {
  const { subscriptionId } = req.params;
  
  const subscription = subscriptionsService.getSubscriptionById(subscriptionId);
  if (!subscription) {
    return res.status(404).json({ error: 'Suscripción no encontrada' });
  }
  
  if (!subscription.mpSubscriptionId) {
    return res.status(400).json({ error: 'Esta suscripción no tiene ID de MP' });
  }
  
  const seller = sellersService.getSellerByUserId(subscription.sellerId);
  if (!seller) {
    return res.status(400).json({ error: 'Vendedor no encontrado' });
  }
  
  try {
    const mpData = await mpSubscriptions.getPreapproval(
      subscription.mpSubscriptionId,
      seller.accessToken
    );
    
    const updated = subscriptionsService.updateSubscription(subscriptionId, {
      status: mpData.status,
      nextPaymentDate: mpData.next_payment_date,
    });
    
    res.json({
      success: true,
      subscription: updated,
      mpData: {
        status: mpData.status,
        nextPaymentDate: mpData.next_payment_date,
        lastModified: mpData.last_modified,
      },
    });
    
  } catch (err) {
    console.error('Error sincronizando suscripción:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ============================================
// PÁGINA DE SUSCRIPCIÓN (HTML)
// ============================================

/**
 * GET /subscriptions/checkout/:planId
 * Página de checkout para suscribirse a un plan
 */
router.get('/checkout/:planId', (req, res) => {
  const { planId } = req.params;
  const plan = subscriptionsService.getPlanById(planId);
  
  if (!plan) {
    return res.status(404).send('Plan no encontrado');
  }
  
  if (!plan.active) {
    return res.status(400).send('Este plan no está disponible');
  }
  
  const seller = sellersService.getSellerByUserId(plan.sellerId);
  
  const html = generateSubscriptionPage(plan, seller);
  res.send(html);
});

/**
 * Genera la página HTML de suscripción
 */
function generateSubscriptionPage(plan, seller) {
  const frequencyText = {
    daily: 'por día',
    weekly: 'por semana',
    monthly: 'por mes',
    bimonthly: 'cada 2 meses',
    quarterly: 'cada 3 meses',
    biannual: 'cada 6 meses',
    yearly: 'por año',
  };

  return `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${plan.name} - Suscribirse</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { 
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; 
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .container {
      background: white;
      border-radius: 16px;
      box-shadow: 0 20px 60px rgba(0,0,0,0.3);
      max-width: 450px;
      width: 100%;
      overflow: hidden;
    }
    .header {
      background: linear-gradient(135deg, #009ee3 0%, #00a650 100%);
      color: white;
      padding: 30px;
      text-align: center;
    }
    .header h1 { font-size: 24px; margin-bottom: 8px; }
    .header .price { font-size: 36px; font-weight: bold; }
    .header .frequency { opacity: 0.9; font-size: 16px; }
    .content { padding: 24px; }
    .description { color: #666; margin-bottom: 20px; line-height: 1.5; }
    .features { margin-bottom: 24px; }
    .features h3 { font-size: 14px; color: #999; margin-bottom: 12px; text-transform: uppercase; }
    .feature { display: flex; align-items: center; gap: 10px; padding: 8px 0; color: #333; }
    .feature::before { content: '✓'; color: #00a650; font-weight: bold; }
    ${plan.trialDays ? `
    .trial-badge {
      background: #fff3cd;
      color: #856404;
      padding: 12px;
      border-radius: 8px;
      text-align: center;
      margin-bottom: 20px;
      font-weight: 500;
    }` : ''}
    .form-group { margin-bottom: 16px; }
    .form-group label { display: block; margin-bottom: 6px; font-weight: 500; color: #333; }
    .form-group input {
      width: 100%;
      padding: 12px;
      border: 1px solid #ddd;
      border-radius: 8px;
      font-size: 16px;
    }
    .form-group input:focus { outline: none; border-color: #009ee3; }
    .subscribe-button {
      width: 100%;
      padding: 16px;
      background: linear-gradient(135deg, #009ee3 0%, #00a650 100%);
      color: white;
      border: none;
      border-radius: 8px;
      font-size: 18px;
      font-weight: 600;
      cursor: pointer;
      transition: transform 0.2s, box-shadow 0.2s;
    }
    .subscribe-button:hover { 
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(0,158,227,0.4);
    }
    .subscribe-button:disabled { background: #ccc; cursor: not-allowed; transform: none; }
    .footer {
      text-align: center;
      padding: 16px;
      border-top: 1px solid #eee;
      color: #666;
      font-size: 12px;
    }
    .error { color: #dc3545; font-size: 14px; margin-top: 8px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>${plan.name}</h1>
      <div class="price">$${plan.amount}</div>
      <div class="frequency">${frequencyText[plan.frequency] || 'por mes'}</div>
    </div>
    
    <div class="content">
      ${plan.description ? `<p class="description">${plan.description}</p>` : ''}
      
      ${plan.trialDays ? `
        <div class="trial-badge">
          🎁 ${plan.trialDays} días de prueba gratis
        </div>
      ` : ''}
      
      ${plan.features?.length ? `
        <div class="features">
          <h3>Incluye</h3>
          ${plan.features.map(f => `<div class="feature">${f}</div>`).join('')}
        </div>
      ` : ''}
      
      <form id="subscribeForm">
        <div class="form-group">
          <label>Email</label>
          <input type="email" id="email" name="email" placeholder="tu@email.com" required>
        </div>
        
        <div class="form-group">
          <label>Nombre (opcional)</label>
          <input type="text" id="name" name="name" placeholder="Tu nombre">
        </div>
        
        <div id="error" class="error"></div>
        
        <button type="submit" class="subscribe-button" id="subscribeButton">
          Suscribirme
        </button>
      </form>
    </div>
    
    <div class="footer">
      ${seller?.businessName ? `<p>${seller.businessName}</p>` : ''}
      <p>Pago seguro con Mercado Pago</p>
    </div>
  </div>
  
  <script>
    const form = document.getElementById('subscribeForm');
    const button = document.getElementById('subscribeButton');
    const errorDiv = document.getElementById('error');
    
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errorDiv.textContent = '';
      button.disabled = true;
      button.textContent = 'Procesando...';
      
      const formData = new FormData(form);
      
      try {
        const response = await fetch('/subscriptions/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            planId: '${plan.id}',
            payerEmail: formData.get('email'),
            payerName: formData.get('name') || undefined,
          }),
        });
        
        const result = await response.json();
        
        if (!response.ok) {
          throw new Error(result.error || 'Error al procesar');
        }
        
        // Redirigir al checkout de MP
        window.location.href = result.checkout.initPoint;
        
      } catch (err) {
        errorDiv.textContent = err.message;
        button.disabled = false;
        button.textContent = 'Suscribirme';
      }
    });
  </script>
</body>
</html>`;
}

module.exports = router;
