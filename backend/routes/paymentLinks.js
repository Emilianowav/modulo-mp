const express = require('express');
const router = express.Router();
const config = require('../config');
const paymentLinksService = require('../services/paymentLinks');
const sellersService = require('../services/sellers');
const mpService = require('../services/mercadopago');

/**
 * GET /payment-links
 * Lista todos los links de pago (opcionalmente filtrados por vendedor)
 * Query: ?sellerId=xxx
 */
router.get('/', (req, res) => {
  const { sellerId } = req.query;
  
  let links;
  if (sellerId) {
    links = paymentLinksService.getLinksBySeller(sellerId);
  } else {
    links = paymentLinksService.getAllLinks();
  }
  
  res.json({
    success: true,
    count: links.length,
    links: links.map(l => ({
      ...l,
      paymentUrl: `${config.appUrl}/pay/${l.slug}`,
    })),
  });
});

/**
 * GET /payment-links/:identifier
 * Obtiene un link por ID o slug
 */
router.get('/:identifier', (req, res) => {
  const { identifier } = req.params;
  const link = paymentLinksService.getLinkByIdOrSlug(identifier);
  
  if (!link) {
    return res.status(404).json({ error: 'Link de pago no encontrado' });
  }
  
  // Obtener info del vendedor
  const seller = sellersService.getSellerByUserId(link.sellerId);
  
  res.json({
    success: true,
    link: {
      ...link,
      paymentUrl: `${config.appUrl}/pay/${link.slug}`,
      seller: seller ? {
        userId: seller.userId,
        businessName: seller.businessName,
      } : null,
    },
  });
});

/**
 * POST /payment-links
 * Crea un nuevo link de pago
 * Body: {
 *   sellerId: string (requerido),
 *   title: string (requerido),
 *   priceType: 'fixed' | 'variable' | 'minimum' | 'customer_chooses',
 *   unitPrice?: number (requerido si priceType es 'fixed' o 'minimum'),
 *   minPrice?: number,
 *   maxPrice?: number,
 *   suggestedPrices?: number[],
 *   description?: string,
 *   imageUrl?: string,
 *   slug?: string,
 *   allowQuantity?: boolean,
 *   maxQuantity?: number,
 *   collectEmail?: boolean,
 *   collectPhone?: boolean,
 *   collectAddress?: boolean,
 *   customFields?: array,
 *   maxUses?: number,
 *   expiresAt?: string (ISO date),
 *   successUrl?: string,
 *   metadata?: object
 * }
 */
router.post('/', (req, res) => {
  const { sellerId, title, priceType, unitPrice } = req.body;
  
  if (!sellerId) {
    return res.status(400).json({ error: 'sellerId es requerido' });
  }
  
  if (!title) {
    return res.status(400).json({ error: 'title es requerido' });
  }
  
  // Validar precio según tipo
  const type = priceType || 'fixed';
  if ((type === 'fixed' || type === 'minimum') && (!unitPrice || unitPrice <= 0)) {
    return res.status(400).json({ error: 'unitPrice es requerido para este tipo de precio' });
  }
  
  // Verificar que el vendedor existe y está activo
  const seller = sellersService.getSellerByUserId(sellerId);
  if (!seller) {
    return res.status(404).json({ error: 'Vendedor no encontrado. Debe conectar su cuenta de MP primero.' });
  }
  if (!seller.active) {
    return res.status(400).json({ error: 'El vendedor está desconectado' });
  }
  
  const link = paymentLinksService.createPaymentLink(req.body);
  
  res.status(201).json({
    success: true,
    link: {
      ...link,
      paymentUrl: `${config.appUrl}/pay/${link.slug}`,
    },
  });
});

/**
 * PUT /payment-links/:linkId
 * Actualiza un link de pago
 */
router.put('/:linkId', (req, res) => {
  const { linkId } = req.params;
  
  const link = paymentLinksService.updatePaymentLink(linkId, req.body);
  
  if (!link) {
    return res.status(404).json({ error: 'Link de pago no encontrado' });
  }
  
  res.json({
    success: true,
    link: {
      ...link,
      paymentUrl: `${config.appUrl}/pay/${link.slug}`,
    },
  });
});

/**
 * DELETE /payment-links/:linkId
 * Desactiva un link de pago
 */
router.delete('/:linkId', (req, res) => {
  const { linkId } = req.params;
  
  const success = paymentLinksService.deactivateLink(linkId);
  
  if (!success) {
    return res.status(404).json({ error: 'Link de pago no encontrado' });
  }
  
  res.json({ success: true, message: 'Link de pago desactivado' });
});

/**
 * POST /payment-links/:identifier/checkout
 * Procesa el pago de un link
 * Body: {
 *   amount?: number (si el precio es variable),
 *   quantity?: number,
 *   payer?: { email, name, surname },
 *   customData?: object (datos de campos personalizados)
 * }
 */
router.post('/:identifier/checkout', async (req, res) => {
  const { identifier } = req.params;
  const { amount, quantity = 1, payer, customData } = req.body;
  
  // Obtener el link
  const link = paymentLinksService.getLinkByIdOrSlug(identifier);
  if (!link) {
    return res.status(404).json({ error: 'Link de pago no encontrado' });
  }
  
  // Validar que el link puede ser usado
  const usabilityCheck = paymentLinksService.validateLinkUsability(link);
  if (!usabilityCheck.valid) {
    return res.status(400).json({ error: usabilityCheck.error });
  }
  
  // Validar el precio
  const priceCheck = paymentLinksService.validateLinkPrice(link, amount || link.unitPrice);
  if (!priceCheck.valid) {
    return res.status(400).json({ error: priceCheck.error });
  }
  
  // Validar cantidad
  const qty = link.allowQuantity ? Math.min(quantity, link.maxQuantity || 10) : 1;
  
  // Obtener el vendedor
  const seller = sellersService.getSellerByUserId(link.sellerId);
  if (!seller || !seller.active) {
    return res.status(400).json({ error: 'El vendedor no está disponible' });
  }
  
  try {
    // Crear preferencia con split payment
    const totalAmount = priceCheck.price * qty;
    const externalReference = `LINK-${link.id}-${Date.now()}`;
    
    const preference = await mpService.createSplitPreference(
      {
        items: [{
          title: link.title,
          quantity: qty,
          unitPrice: priceCheck.price,
          description: link.description,
        }],
        payer: payer,
        backUrls: link.successUrl ? {
          success: link.successUrl,
          failure: link.successUrl,
          pending: link.successUrl,
        } : undefined,
        externalReference,
        notificationUrl: `${config.appUrl}/webhooks/payments`,
      },
      seller,
      null // Usa la comisión configurada en el sistema
    );
    
    // Incrementar uso del link
    paymentLinksService.incrementLinkUsage(link.id, totalAmount);
    
    res.json({
      success: true,
      checkout: {
        preferenceId: preference.id,
        initPoint: preference.initPoint,
        sandboxInitPoint: preference.sandboxInitPoint,
        externalReference: preference.externalReference,
        total: preference.total,
        marketplaceFee: preference.marketplaceFee,
        sellerAmount: preference.sellerAmount,
      },
    });
    
  } catch (err) {
    console.error('Error creando checkout:', err.message);
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /pay/:slug
 * Página de pago (HTML) para un link
 */
router.get('/pay/:slug', (req, res) => {
  const { slug } = req.params;
  const link = paymentLinksService.getLinkByIdOrSlug(slug);
  
  if (!link) {
    return res.status(404).send('Link de pago no encontrado');
  }
  
  // Validar que el link puede ser usado
  const usabilityCheck = paymentLinksService.validateLinkUsability(link);
  if (!usabilityCheck.valid) {
    return res.status(400).send(usabilityCheck.error);
  }
  
  const seller = sellersService.getSellerByUserId(link.sellerId);
  
  // Generar página de pago
  const html = generatePaymentPage(link, seller);
  res.send(html);
});

/**
 * Genera la página HTML de pago
 */
function generatePaymentPage(link, seller) {
  const showAmountInput = ['variable', 'minimum', 'customer_chooses'].includes(link.priceType);
  const showQuantity = link.allowQuantity;
  
  return `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${link.title} - Pagar</title>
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
      background: #009ee3;
      color: white;
      padding: 24px;
      text-align: center;
    }
    .header h1 { font-size: 24px; margin-bottom: 8px; }
    .header p { opacity: 0.9; font-size: 14px; }
    .content { padding: 24px; }
    ${link.imageUrl ? `
    .product-image {
      width: 100%;
      height: 200px;
      object-fit: cover;
      border-radius: 8px;
      margin-bottom: 16px;
    }` : ''}
    .description { color: #666; margin-bottom: 20px; line-height: 1.5; }
    .price-display {
      background: #f8f9fa;
      padding: 16px;
      border-radius: 8px;
      text-align: center;
      margin-bottom: 20px;
    }
    .price-display .label { color: #666; font-size: 14px; }
    .price-display .amount { font-size: 32px; font-weight: bold; color: #333; }
    .form-group { margin-bottom: 16px; }
    .form-group label { display: block; margin-bottom: 6px; font-weight: 500; color: #333; }
    .form-group input, .form-group select {
      width: 100%;
      padding: 12px;
      border: 1px solid #ddd;
      border-radius: 8px;
      font-size: 16px;
    }
    .form-group input:focus { outline: none; border-color: #009ee3; }
    ${link.suggestedPrices?.length ? `
    .suggested-prices {
      display: flex;
      gap: 8px;
      margin-bottom: 12px;
    }
    .suggested-price {
      flex: 1;
      padding: 10px;
      border: 2px solid #ddd;
      border-radius: 8px;
      background: white;
      cursor: pointer;
      text-align: center;
      font-weight: 500;
      transition: all 0.2s;
    }
    .suggested-price:hover, .suggested-price.selected {
      border-color: #009ee3;
      background: #e7f5ff;
    }` : ''}
    .pay-button {
      width: 100%;
      padding: 16px;
      background: #00a650;
      color: white;
      border: none;
      border-radius: 8px;
      font-size: 18px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.2s;
    }
    .pay-button:hover { background: #008c44; }
    .pay-button:disabled { background: #ccc; cursor: not-allowed; }
    .seller-info {
      text-align: center;
      padding: 16px;
      border-top: 1px solid #eee;
      color: #666;
      font-size: 12px;
    }
    .error { color: #dc3545; font-size: 14px; margin-top: 8px; }
    .loading { display: none; }
    .loading.show { display: block; text-align: center; padding: 20px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>${link.title}</h1>
      ${seller?.businessName ? `<p>${seller.businessName}</p>` : ''}
    </div>
    
    <div class="content">
      ${link.imageUrl ? `<img src="${link.imageUrl}" alt="${link.title}" class="product-image">` : ''}
      
      ${link.description ? `<p class="description">${link.description}</p>` : ''}
      
      ${link.priceType === 'fixed' ? `
        <div class="price-display">
          <div class="label">Total a pagar</div>
          <div class="amount">$${link.unitPrice}</div>
        </div>
      ` : ''}
      
      <form id="paymentForm">
        ${showAmountInput ? `
          ${link.suggestedPrices?.length ? `
            <div class="form-group">
              <label>Seleccionar monto</label>
              <div class="suggested-prices">
                ${link.suggestedPrices.map(p => `
                  <button type="button" class="suggested-price" data-amount="${p}">$${p}</button>
                `).join('')}
              </div>
            </div>
          ` : ''}
          <div class="form-group">
            <label>Monto ${link.priceType === 'minimum' ? `(mínimo $${link.unitPrice})` : ''}</label>
            <input type="number" id="amount" name="amount" 
              min="${link.minPrice || link.unitPrice || 1}" 
              ${link.maxPrice ? `max="${link.maxPrice}"` : ''}
              value="${link.unitPrice || link.minPrice || ''}"
              placeholder="Ingrese el monto"
              required>
          </div>
        ` : ''}
        
        ${showQuantity ? `
          <div class="form-group">
            <label>Cantidad</label>
            <select id="quantity" name="quantity">
              ${Array.from({length: link.maxQuantity || 10}, (_, i) => i + 1)
                .map(n => `<option value="${n}">${n}</option>`).join('')}
            </select>
          </div>
        ` : ''}
        
        ${link.collectEmail ? `
          <div class="form-group">
            <label>Email</label>
            <input type="email" id="email" name="email" placeholder="tu@email.com" required>
          </div>
        ` : ''}
        
        ${link.collectPhone ? `
          <div class="form-group">
            <label>Teléfono</label>
            <input type="tel" id="phone" name="phone" placeholder="+54 11 1234-5678">
          </div>
        ` : ''}
        
        <div id="error" class="error"></div>
        
        <button type="submit" class="pay-button" id="payButton">
          Pagar con Mercado Pago
        </button>
      </form>
      
      <div id="loading" class="loading">
        <p>Procesando...</p>
      </div>
    </div>
    
    <div class="seller-info">
      Pago procesado de forma segura por Mercado Pago
    </div>
  </div>
  
  <script>
    const form = document.getElementById('paymentForm');
    const payButton = document.getElementById('payButton');
    const errorDiv = document.getElementById('error');
    const loadingDiv = document.getElementById('loading');
    
    // Manejar selección de montos sugeridos
    document.querySelectorAll('.suggested-price').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.suggested-price').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        document.getElementById('amount').value = btn.dataset.amount;
      });
    });
    
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errorDiv.textContent = '';
      payButton.disabled = true;
      loadingDiv.classList.add('show');
      
      const formData = new FormData(form);
      const data = {
        amount: parseFloat(formData.get('amount')) || ${link.unitPrice || 0},
        quantity: parseInt(formData.get('quantity')) || 1,
        payer: {
          email: formData.get('email') || undefined,
        },
      };
      
      try {
        const response = await fetch('/payment-links/${link.slug}/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        
        const result = await response.json();
        
        if (!response.ok) {
          throw new Error(result.error || 'Error procesando el pago');
        }
        
        // Redirigir al checkout de MP
        window.location.href = result.checkout.initPoint;
        
      } catch (err) {
        errorDiv.textContent = err.message;
        payButton.disabled = false;
        loadingDiv.classList.remove('show');
      }
    });
  </script>
</body>
</html>`;
}

module.exports = router;
