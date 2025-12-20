# 📘 Documentación Completa: Split Payment End-to-End

## 🎯 Resumen Ejecutivo

El sistema de **Split Payment** (Pago Dividido) permite que tu SaaS funcione como un **marketplace**, donde:
- Los **vendedores** (empresas clientes) reciben el dinero de sus ventas
- Tu **plataforma** cobra una comisión automática de cada transacción
- Todo se procesa a través de **Mercado Pago** sin que tengas que manejar el dinero directamente

---

## 🏗️ Arquitectura del Sistema

```
┌─────────────────────────────────────────────────────────────┐
│                    FLUJO SPLIT PAYMENT                      │
└─────────────────────────────────────────────────────────────┘

1. CLIENTE FINAL                    2. TU BACKEND
   (comprador)                         (marketplace)
        │                                   │
        │ Hace clic en "Pagar"             │
        └──────────────────────────────────▶│
                                            │
                                            │ Crea preferencia con
                                            │ marketplace_fee usando
                                            │ access_token del vendedor
                                            │
                                            ▼
                                    3. MERCADO PAGO
                                       (procesador)
                                            │
                                            │ Procesa el pago
                                            │ Divide automáticamente
                                            │
                        ┌───────────────────┴───────────────────┐
                        ▼                                       ▼
                4. VENDEDOR                             5. TU PLATAFORMA
                   (seller)                                (marketplace)
                   Recibe $900                             Recibe $100
                   (90%)                                   (10% comisión)
```

---

## 🔧 Configuración: Variables de Entorno

### Backend (`mp-module/backend/.env`)

```env
# ═══════════════════════════════════════════════════════════
# CREDENCIALES DE MERCADO PAGO (MARKETPLACE/INTEGRADOR)
# ═══════════════════════════════════════════════════════════
# Obtener de: https://www.mercadopago.com.ar/developers/panel

# Access Token del marketplace (tu aplicación)
MP_ACCESS_TOKEN=APP_USR-1234567890-123456-abcdef1234567890abcdef1234567890-123456789

# Public Key del marketplace
MP_PUBLIC_KEY=APP_USR-abcdef12-3456-7890-abcd-ef1234567890

# Client ID de tu aplicación (para OAuth)
MP_CLIENT_ID=1234567890123456

# Client Secret de tu aplicación (para OAuth)
MP_CLIENT_SECRET=abcdefghijklmnopqrstuvwxyz1234567890

# Webhook Secret (opcional, para validar firma HMAC)
MP_WEBHOOK_SECRET=tu_webhook_secret_aqui

# ═══════════════════════════════════════════════════════════
# URLS DE LA APLICACIÓN
# ═══════════════════════════════════════════════════════════

# URL del backend (donde corre el módulo MP)
APP_URL=http://localhost:3001

# URL del frontend (para redirecciones OAuth)
FRONTEND_URL=http://localhost:3000

# ═══════════════════════════════════════════════════════════
# CONFIGURACIÓN DEL SERVIDOR
# ═══════════════════════════════════════════════════════════

# Puerto del servidor backend
PORT=3001

# ═══════════════════════════════════════════════════════════
# COMISIÓN DEL MARKETPLACE (SPLIT PAYMENT)
# ═══════════════════════════════════════════════════════════

# Porcentaje de comisión que cobra tu plataforma
# Ejemplo: 10 = 10% de comisión
# Si el cliente paga $1000, el vendedor recibe $900 y tú $100
MARKETPLACE_FEE_PERCENT=10
```

### Frontend (Next.js/React)

```env
# URL del backend del módulo MP
NEXT_PUBLIC_MP_API_URL=http://localhost:3001
```

---

## 📋 Configuración en Mercado Pago Developers

### Paso 1: Crear Aplicación

1. Ir a: https://www.mercadopago.com.ar/developers/panel
2. Crear nueva aplicación
3. Seleccionar:
   - **Producto**: Checkout Pro
   - **Modelo de integración**: Marketplace
4. Guardar las credenciales generadas

### Paso 2: Configurar OAuth

En la sección de tu aplicación:

```
Redirect URI: https://tu-backend.com/oauth/callback
```

**Importante**: 
- En desarrollo, usar ngrok o similar para HTTPS
- En producción, debe ser HTTPS obligatoriamente

### Paso 3: Configurar Webhooks (Opcional)

```
Webhook URL: https://tu-backend.com/webhooks/payments
```

Eventos a suscribirse:
- `payment`
- `merchant_order`

---

## 💻 Implementación Backend

### 1. Configuración (`backend/config/index.js`)

```javascript
require('dotenv').config();

module.exports = {
  mp: {
    accessToken: process.env.MP_ACCESS_TOKEN,
    publicKey: process.env.MP_PUBLIC_KEY,
    clientId: process.env.MP_CLIENT_ID,
    clientSecret: process.env.MP_CLIENT_SECRET,
    webhookSecret: process.env.MP_WEBHOOK_SECRET,
  },
  appUrl: process.env.APP_URL || 'http://localhost:3001',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
  port: process.env.PORT || 3001,
  
  // ⭐ CLAVE: Porcentaje de comisión del marketplace
  marketplaceFeePercent: parseFloat(process.env.MARKETPLACE_FEE_PERCENT) || 10,
};
```

### 2. Servicio de Mercado Pago (`backend/services/mercadopago.js`)

**Función clave: `createSplitPreference`**

```javascript
async function createSplitPreference(options, seller, marketplaceFee = null) {
  const { items, payer, backUrls, externalReference, notificationUrl } = options;
  
  // 1️⃣ Calcular el total de la compra
  const total = items.reduce((sum, item) => 
    sum + (item.unitPrice * (item.quantity || 1)), 0
  );
  
  // 2️⃣ Calcular comisión del marketplace
  // Si no se especifica, usar el porcentaje configurado
  const fee = marketplaceFee !== null 
    ? marketplaceFee 
    : Math.round(total * (config.marketplaceFeePercent / 100) * 100) / 100;
  
  // 3️⃣ CLAVE: Crear cliente con el access token del VENDEDOR
  // Esto hace que el pago vaya a la cuenta del vendedor
  const sellerClient = new MercadoPagoConfig({
    accessToken: seller.accessToken,  // ⭐ Token del vendedor, no del marketplace
    options: { timeout: 5000 }
  });
  
  const sellerPreference = new Preference(sellerClient);
  
  // 4️⃣ Crear la preferencia con split payment
  const preferenceData = await sellerPreference.create({
    body: {
      items: items.map(item => ({
        title: item.title,
        quantity: item.quantity || 1,
        unit_price: item.unitPrice,
        currency_id: item.currency || 'ARS',
        description: item.description || '',
      })),
      payer: payer ? {
        email: payer.email,
        name: payer.name,
        surname: payer.surname,
      } : undefined,
      back_urls: backUrls,
      auto_return: backUrls ? 'approved' : undefined,
      external_reference: externalReference || `ORDER-${Date.now()}`,
      notification_url: notificationUrl,
      
      // ⭐⭐⭐ CLAVE DEL SPLIT PAYMENT ⭐⭐⭐
      marketplace_fee: fee,  // Comisión que va al marketplace
      marketplace: config.mp.clientId,  // Identificador del marketplace
    }
  });
  
  return {
    id: preferenceData.id,
    initPoint: preferenceData.init_point,
    sandboxInitPoint: preferenceData.sandbox_init_point,
    externalReference: preferenceData.external_reference,
    marketplaceFee: fee,
    sellerAmount: total - fee,  // Lo que recibe el vendedor
    total: total,
  };
}
```

**¿Cómo funciona el split?**

1. Se usa el `accessToken` del **vendedor** para crear la preferencia
2. Esto hace que el pago vaya a la cuenta del vendedor
3. El campo `marketplace_fee` indica cuánto se retiene para el marketplace
4. El campo `marketplace` identifica qué marketplace está cobrando la comisión
5. Mercado Pago automáticamente:
   - Deposita `(total - marketplace_fee)` al vendedor
   - Deposita `marketplace_fee` al marketplace

### 3. Ruta de Pagos (`backend/routes/payments.js`)

```javascript
router.post('/create-split-preference', async (req, res) => {
  try {
    const { sellerId, items, payer, backUrls, externalReference, marketplaceFee } = req.body;
    
    // Validaciones
    if (!sellerId) {
      return res.status(400).json({ error: 'sellerId is required' });
    }
    
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'items is required' });
    }
    
    // 1️⃣ Obtener vendedor de la base de datos
    const seller = sellersService.getSellerByUserId(sellerId);
    
    if (!seller) {
      return res.status(404).json({ 
        error: 'Seller not found. The seller must connect their MP account first.' 
      });
    }
    
    if (!seller.active) {
      return res.status(400).json({ error: 'Seller is disconnected' });
    }
    
    // 2️⃣ Crear preferencia con split payment
    const notificationUrl = `${config.appUrl}/webhooks/payments`;
    
    const preference = await mpService.createSplitPreference(
      {
        items,
        payer,
        backUrls,
        externalReference,
        notificationUrl,
      },
      seller,
      marketplaceFee  // Opcional: comisión fija en lugar de porcentaje
    );
    
    // 3️⃣ Retornar la preferencia
    res.json({
      success: true,
      preference: {
        id: preference.id,
        initPoint: preference.initPoint,
        sandboxInitPoint: preference.sandboxInitPoint,
        externalReference: preference.externalReference,
        marketplaceFee: preference.marketplaceFee,
        sellerAmount: preference.sellerAmount,
        total: preference.total,
      }
    });
    
  } catch (err) {
    console.error('❌ Error creando split preference:', err.message);
    res.status(500).json({ error: err.message });
  }
});
```

---

## 🎨 Implementación Frontend

### 1. API Client (`frontend/lib/api.ts`)

```typescript
const API_URL = process.env.NEXT_PUBLIC_MP_API_URL || 'http://localhost:3001';

export interface PaymentItem {
  title: string;
  quantity?: number;
  unitPrice: number;
  description?: string;
  currency?: string;
}

export async function createSplitPreference(options: {
  sellerId: string;
  items: PaymentItem[];
  payer?: Payer;
  backUrls?: BackUrls;
  externalReference?: string;
  marketplaceFee?: number;  // Opcional: comisión fija
}): Promise<PreferenceResponse> {
  const response = await fetch(`${API_URL}/payments/create-split-preference`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(options),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Error creating split preference');
  }

  return response.json();
}
```

### 2. Hook de React (`frontend/hooks/useMercadoPago.ts`)

```typescript
export function useMercadoPago(options: UseMercadoPagoOptions = {}) {
  const { sandbox = false } = options;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const splitCheckout = useCallback(async (params: {
    sellerId: string;
    items: api.PaymentItem[];
    payer?: api.Payer;
    backUrls?: api.BackUrls;
    externalReference?: string;
    marketplaceFee?: number;
  }) => {
    setLoading(true);
    setError(null);

    try {
      // 1️⃣ Crear preferencia con split
      const result = await api.createSplitPreference(params);
      
      // 2️⃣ Redirigir al checkout de MP
      const redirectUrl = sandbox 
        ? result.preference.sandboxInitPoint 
        : result.preference.initPoint;

      window.location.href = redirectUrl;
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [sandbox]);

  return { splitCheckout, loading, error };
}
```

### 3. Componente de Botón (`frontend/components/MPSplitCheckoutButton.tsx`)

```typescript
export function MPSplitCheckoutButton({
  sellerId,
  items,
  payer,
  backUrls,
  externalReference,
  marketplaceFee,
  sandbox = false,
  className,
  children,
  onError,
  onLoading,
}: MPSplitCheckoutButtonProps) {
  const { splitCheckout, loading, error } = useMercadoPago({ sandbox });
  const [internalLoading, setInternalLoading] = useState(false);

  const handleClick = async () => {
    setInternalLoading(true);
    onLoading?.(true);

    try {
      await splitCheckout({
        sellerId,
        items,
        payer,
        backUrls,
        externalReference,
        marketplaceFee,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error';
      onError?.(message);
    } finally {
      setInternalLoading(false);
      onLoading?.(false);
    }
  };

  return (
    <button onClick={handleClick} disabled={loading || internalLoading}>
      {loading || internalLoading ? 'Procesando...' : children || 'Pagar con Mercado Pago'}
    </button>
  );
}
```

### 4. Ejemplo de Uso

```tsx
import { MPSplitCheckoutButton } from '@/mp-module/frontend';

function ProductPage() {
  return (
    <MPSplitCheckoutButton
      sellerId="123456789"  // ID de MP del vendedor
      items={[
        {
          title: 'Producto del Vendedor',
          unitPrice: 1000,
          quantity: 1,
          description: 'Descripción del producto'
        }
      ]}
      marketplaceFee={100}  // Opcional: $100 fijos en lugar de 10%
      backUrls={{
        success: 'https://tu-app.com/success',
        failure: 'https://tu-app.com/failure',
        pending: 'https://tu-app.com/pending'
      }}
      externalReference="ORDER-12345"
      onError={(error) => console.error('Error:', error)}
    >
      Comprar Ahora
    </MPSplitCheckoutButton>
  );
}
```

---

## 🔐 OAuth: Conectar Vendedores

### Flujo de Conexión

```
1. Usuario hace clic en "Conectar Mercado Pago"
        ↓
2. Redirige a: /oauth/authorize?internalId=SELLER-001
        ↓
3. Backend genera URL de autorización de MP
        ↓
4. Usuario autoriza en Mercado Pago
        ↓
5. MP redirige a: /oauth/callback?code=AUTH_CODE
        ↓
6. Backend intercambia code por tokens
        ↓
7. Guarda: accessToken, refreshToken, userId
        ↓
8. Redirige al frontend con: ?mp_status=success&mp_user_id=123456789
```

### Implementación

**Backend - Iniciar OAuth:**

```javascript
router.get('/authorize', (req, res) => {
  const { internalId, redirectUrl } = req.query;
  
  const callbackUrl = `${config.appUrl}/oauth/callback`;
  const state = JSON.stringify({ internalId, redirectUrl });
  
  // Generar URL de autorización de MP
  const authUrl = mpService.getAuthorizationUrl(callbackUrl, state);
  
  res.redirect(authUrl);
});
```

**Backend - Callback OAuth:**

```javascript
router.get('/callback', async (req, res) => {
  const { code, state } = req.query;
  
  try {
    // 1️⃣ Intercambiar code por tokens
    const tokenData = await mpService.exchangeCodeForToken(
      code, 
      `${config.appUrl}/oauth/callback`
    );
    
    // 2️⃣ Guardar seller en base de datos
    const seller = await sellersService.saveSeller({
      userId: tokenData.userId,
      accessToken: tokenData.accessToken,
      refreshToken: tokenData.refreshToken,
      publicKey: tokenData.publicKey,
      expiresIn: tokenData.expiresIn,
      internalId: stateData.internalId,
    });
    
    // 3️⃣ Redirigir al frontend
    const redirectUrl = stateData.redirectUrl || config.frontendUrl;
    res.redirect(`${redirectUrl}?mp_status=success&mp_user_id=${seller.userId}`);
    
  } catch (error) {
    res.redirect(`${redirectUrl}?mp_status=error&mp_error=${error.message}`);
  }
});
```

**Frontend - Botón de Conexión:**

```tsx
import { MPConnectButton } from '@/mp-module/frontend';

function SellerSettings() {
  return (
    <MPConnectButton
      internalId="seller-001"
      redirectUrl={window.location.href}
    >
      Conectar Mercado Pago
    </MPConnectButton>
  );
}
```

---

## 💰 Cálculo de Comisiones

### Opción 1: Porcentaje (Configurado en .env)

```javascript
// .env
MARKETPLACE_FEE_PERCENT=10

// Cálculo automático
const total = 1000;  // Cliente paga $1000
const fee = total * 0.10;  // $100 (10%)
const sellerAmount = total - fee;  // $900

// Resultado:
// - Vendedor recibe: $900
// - Marketplace recibe: $100
```

### Opción 2: Monto Fijo (Por transacción)

```javascript
// En el request
{
  "sellerId": "123456789",
  "items": [{"title": "Producto", "unitPrice": 1000, "quantity": 1}],
  "marketplaceFee": 150  // ⭐ Comisión fija de $150
}

// Resultado:
// - Total: $1000
// - Vendedor recibe: $850
// - Marketplace recibe: $150
```

### Opción 3: Lógica Personalizada

```javascript
// En el backend, antes de crear la preferencia
function calcularComision(total, sellerId) {
  // Comisión escalonada según el monto
  if (total < 1000) return total * 0.15;  // 15% para montos bajos
  if (total < 5000) return total * 0.10;  // 10% para montos medios
  return total * 0.05;  // 5% para montos altos
}

const fee = calcularComision(total, sellerId);
```

---

## 📊 Flujo Completo de Datos

### 1. Cliente hace clic en "Pagar"

```javascript
// Frontend
<MPSplitCheckoutButton
  sellerId="123456789"
  items={[{ title: "Producto", unitPrice: 1000, quantity: 1 }]}
/>
```

### 2. Frontend llama al backend

```http
POST /payments/create-split-preference
Content-Type: application/json

{
  "sellerId": "123456789",
  "items": [
    {
      "title": "Producto",
      "unitPrice": 1000,
      "quantity": 1
    }
  ]
}
```

### 3. Backend busca el seller

```javascript
const seller = await Seller.findOne({ userId: "123456789" });
// seller.accessToken = "APP_USR-xxx-xxx"
// seller.refreshToken = "TG-xxx-xxx"
```

### 4. Backend crea preferencia con token del seller

```javascript
const sellerClient = new MercadoPagoConfig({
  accessToken: seller.accessToken  // ⭐ Token del vendedor
});

const preference = await sellerPreference.create({
  body: {
    items: [...],
    marketplace_fee: 100,  // $100 de comisión
    marketplace: "1234567890123456"  // Tu Client ID
  }
});
```

### 5. Backend responde con URL de checkout

```json
{
  "success": true,
  "preference": {
    "id": "123456789-abcd-1234-abcd-123456789abc",
    "initPoint": "https://www.mercadopago.com.ar/checkout/v1/redirect?pref_id=xxx",
    "sandboxInitPoint": "https://sandbox.mercadopago.com.ar/checkout/v1/redirect?pref_id=xxx",
    "marketplaceFee": 100,
    "sellerAmount": 900,
    "total": 1000
  }
}
```

### 6. Frontend redirige al cliente

```javascript
window.location.href = preference.initPoint;
// Cliente va a Mercado Pago
```

### 7. Cliente paga en Mercado Pago

- Elige método de pago (tarjeta, transferencia, etc.)
- Completa el pago
- MP procesa la transacción

### 8. Mercado Pago divide el dinero

```
Total pagado: $1000
├─ Vendedor (seller): $900 (depositado en su cuenta de MP)
└─ Marketplace (tú): $100 (depositado en tu cuenta de MP)
```

### 9. MP redirige al cliente

```
https://tu-app.com/success?collection_id=123&collection_status=approved
```

### 10. MP envía webhook a tu backend

```http
POST /webhooks/payments
Content-Type: application/json
x-signature: HMAC_SIGNATURE

{
  "action": "payment.created",
  "data": {
    "id": "123456789"
  }
}
```

### 11. Backend procesa el webhook

```javascript
webhookEvents.on('payment.approved', async (payment) => {
  console.log('Pago aprobado:', payment.id);
  
  // Actualizar orden en tu base de datos
  // Enviar email de confirmación
  // Activar servicio/producto
  // etc.
});
```

---

## 🔍 Verificación y Debugging

### Ver información de un pago

```bash
curl http://localhost:3001/payments/123456789?sellerId=123456789
```

### Ver vendedores conectados

```bash
curl http://localhost:3001/sellers
```

### Logs importantes

```javascript
// En createSplitPreference
console.log('Creating split preference:');
console.log('- Seller ID:', seller.userId);
console.log('- Total:', total);
console.log('- Marketplace Fee:', fee);
console.log('- Seller Amount:', total - fee);
console.log('- Using seller access token:', seller.accessToken.substring(0, 20) + '...');
```

---

## ⚠️ Errores Comunes

### 1. "Seller not found"

**Causa**: El vendedor no ha conectado su cuenta de MP

**Solución**: El vendedor debe hacer el flujo OAuth primero

```javascript
// Verificar si el seller existe
const seller = await Seller.findOne({ userId: sellerId });
if (!seller) {
  throw new Error('Seller must connect their MP account first');
}
```

### 2. "Invalid access token"

**Causa**: El token del vendedor expiró (expiran cada 6 horas)

**Solución**: Renovar el token automáticamente

```javascript
if (seller.expiresAt < new Date()) {
  const newTokens = await mpService.refreshAccessToken(seller.refreshToken);
  seller.accessToken = newTokens.accessToken;
  seller.refreshToken = newTokens.refreshToken;
  await seller.save();
}
```

### 3. "Marketplace fee exceeds total"

**Causa**: La comisión es mayor que el total de la compra

**Solución**: Validar antes de crear la preferencia

```javascript
if (fee >= total) {
  throw new Error('Marketplace fee cannot exceed total amount');
}
```

### 4. "OAuth redirect URI mismatch"

**Causa**: La URI de callback no coincide con la configurada en MP

**Solución**: Verificar en MP Developers que la URI sea exacta

```
Configurado en MP: https://tu-backend.com/oauth/callback
Usado en código: https://tu-backend.com/oauth/callback
                 ✅ Deben ser EXACTAMENTE iguales
```

---

## 🚀 Checklist de Producción

- [ ] **HTTPS obligatorio** para OAuth y webhooks
- [ ] **Credenciales de producción** configuradas en .env
- [ ] **Redirect URI** actualizada en MP Developers
- [ ] **Webhook URL** configurada y accesible públicamente
- [ ] **Base de datos** para persistir sellers (no usar JSON)
- [ ] **Renovación automática** de tokens implementada
- [ ] **Manejo de errores** robusto en todos los endpoints
- [ ] **Logs** de transacciones para auditoría
- [ ] **Rate limiting** en endpoints públicos
- [ ] **Validación de webhooks** con HMAC signature
- [ ] **Backup** de datos de sellers y transacciones
- [ ] **Monitoreo** de pagos fallidos y tokens expirados

---

## 📚 Referencias

- **Mercado Pago Developers**: https://www.mercadopago.com.ar/developers/es/docs
- **Split Payments**: https://www.mercadopago.com.ar/developers/es/docs/checkout-pro/additional-content/split-payments
- **OAuth**: https://www.mercadopago.com.ar/developers/es/docs/security/oauth/introduction
- **Webhooks**: https://www.mercadopago.com.ar/developers/es/docs/your-integrations/notifications/webhooks

---

## 💡 Tips y Best Practices

### 1. Comisión Dinámica

```javascript
// Ajustar comisión según el vendedor
function getMarketplaceFee(sellerId, total) {
  const seller = sellers.find(s => s.userId === sellerId);
  
  // Vendedores premium pagan menos comisión
  if (seller.tier === 'premium') {
    return total * 0.05;  // 5%
  }
  
  return total * 0.10;  // 10% estándar
}
```

### 2. Reintentos Automáticos

```javascript
// Si falla la creación de preferencia, reintentar
async function createSplitPreferenceWithRetry(options, seller, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      return await createSplitPreference(options, seller);
    } catch (error) {
      if (i === retries - 1) throw error;
      await sleep(1000 * (i + 1));  // Esperar 1s, 2s, 3s
    }
  }
}
```

### 3. Validación de Sellers

```javascript
// Verificar que el seller esté activo y tenga tokens válidos
async function validateSeller(sellerId) {
  const seller = await Seller.findOne({ userId: sellerId });
  
  if (!seller) {
    throw new Error('SELLER_NOT_FOUND');
  }
  
  if (!seller.active) {
    throw new Error('SELLER_INACTIVE');
  }
  
  if (seller.expiresAt < new Date()) {
    // Renovar token automáticamente
    await refreshSellerToken(seller);
  }
  
  return seller;
}
```

---

## 🎓 Resumen Final

**Split Payment en 3 pasos:**

1. **Conectar vendedor** → OAuth para obtener su `accessToken`
2. **Crear preferencia** → Usar el `accessToken` del vendedor + `marketplace_fee`
3. **Cobrar automáticamente** → MP divide el dinero entre vendedor y marketplace

**Configuración mínima:**

```env
MP_ACCESS_TOKEN=tu_token_marketplace
MP_CLIENT_ID=tu_client_id
MP_CLIENT_SECRET=tu_client_secret
MARKETPLACE_FEE_PERCENT=10
```

**Código mínimo:**

```javascript
// Backend
const preference = await createSplitPreference(
  { items: [...] },
  seller,  // Tiene accessToken
  100      // $100 de comisión
);

// Frontend
<MPSplitCheckoutButton
  sellerId="123456789"
  items={[...]}
  marketplaceFee={100}
/>
```

¡Y listo! El sistema de split payment está funcionando. 🎉
