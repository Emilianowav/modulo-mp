# MP Module - Mercado Pago para SaaS

Módulo completo para integrar Mercado Pago en aplicaciones SaaS/Marketplace.

## Funcionalidades

| Feature | Descripción |
|---------|-------------|
| **Checkout Pro** | Pagos simples con redirección a MP |
| **OAuth** | Conectar vendedores externos a tu plataforma |
| **Split Payments** | Cobrar comisiones automáticas como marketplace |
| **Payment Links** | Links de pago personalizables por vendedor |
| **Suscripciones** | Pagos recurrentes con planes configurables |
| **Webhooks** | Notificaciones en tiempo real |

---

## Estructura del Proyecto

```
mp-module/
├── backend/
│   ├── config/                 # Configuración
│   ├── data/                   # Persistencia JSON
│   ├── middleware/
│   │   └── webhook.js          # Validación HMAC
│   ├── routes/
│   │   ├── oauth.js            # Conexión vendedores
│   │   ├── payments.js         # Pagos simples y split
│   │   ├── paymentLinks.js     # Links de pago
│   │   ├── products.js         # Productos por vendedor
│   │   ├── sellers.js          # Gestión vendedores
│   │   ├── subscriptions.js    # Suscripciones
│   │   └── webhooks.js         # Notificaciones MP
│   ├── services/
│   │   ├── mercadopago.js      # SDK wrapper
│   │   ├── mpSubscriptions.js  # API suscripciones
│   │   ├── paymentLinks.js     # Lógica links
│   │   ├── products.js         # Lógica productos
│   │   ├── sellers.js          # Persistencia vendedores
│   │   └── subscriptions.js    # Lógica suscripciones
│   ├── index.js                # Entry point
│   └── package.json
│
└── frontend/
    ├── components/
    │   ├── MPCheckoutButton.tsx
    │   ├── MPSplitCheckoutButton.tsx
    │   └── MPConnectButton.tsx
    ├── hooks/
    │   └── useMercadoPago.ts
    ├── lib/
    │   └── api.ts
    └── index.ts
```

---

## Instalación Rápida

```bash
# 1. Clonar/copiar el módulo
cd mp-module/backend

# 2. Instalar dependencias
npm install

# 3. Configurar credenciales
cp .env.example .env
# Editar .env con tus datos de MP Developers

# 4. Iniciar servidor
npm start
```

Ver **[INTEGRACION.md](./INTEGRACION.md)** para guía paso a paso.

---

## Configuración

### Variables de Entorno

```env
# Credenciales MP (obtener de developers.mercadopago.com)
MP_ACCESS_TOKEN=APP_USR-xxx
MP_PUBLIC_KEY=APP_USR-xxx
MP_CLIENT_ID=123456
MP_CLIENT_SECRET=xxx

# Webhook (opcional, para validar firma)
MP_WEBHOOK_SECRET=xxx

# URLs
APP_URL=https://tu-backend.com
FRONTEND_URL=https://tu-frontend.com

# Servidor
PORT=3001

# Comisión marketplace (%)
MARKETPLACE_FEE_PERCENT=10
```

---

## API Endpoints

### Health & Info

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/health` | Estado del servidor |
| GET | `/` | Info y lista de endpoints |

### OAuth (Conexión de Vendedores)

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/oauth/authorize` | Inicia flujo OAuth |
| GET | `/oauth/callback` | Callback de MP |
| POST | `/oauth/refresh` | Renueva token |
| DELETE | `/oauth/disconnect/:userId` | Desconecta vendedor |

### Sellers (Vendedores)

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/sellers` | Lista vendedores |
| GET | `/sellers/:userId` | Obtiene vendedor |
| PUT | `/sellers/:userId` | Actualiza vendedor |
| DELETE | `/sellers/:userId` | Elimina vendedor |

### Payments (Pagos)

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| POST | `/payments/create-preference` | Pago simple |
| POST | `/payments/create-split-preference` | Pago con split |
| GET | `/payments/:paymentId` | Info de pago |

### Products (Productos)

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/products` | Lista productos |
| GET | `/products?sellerId=xxx` | Productos de vendedor |
| GET | `/products/:productId` | Obtiene producto |
| POST | `/products` | Crea producto |
| PUT | `/products/:productId` | Actualiza producto |
| DELETE | `/products/:productId` | Elimina producto |

### Payment Links (Links de Pago)

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/payment-links` | Lista links |
| GET | `/payment-links/:id` | Obtiene link |
| POST | `/payment-links` | Crea link |
| PUT | `/payment-links/:id` | Actualiza link |
| DELETE | `/payment-links/:id` | Desactiva link |
| POST | `/payment-links/:slug/checkout` | Procesa pago |
| GET | `/pay/:slug` | Página de pago HTML |

### Subscriptions (Suscripciones)

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/subscriptions/plans` | Lista planes |
| GET | `/subscriptions/plans/:id` | Obtiene plan |
| POST | `/subscriptions/plans` | Crea plan |
| PUT | `/subscriptions/plans/:id` | Actualiza plan |
| DELETE | `/subscriptions/plans/:id` | Desactiva plan |
| GET | `/subscriptions` | Lista suscripciones |
| POST | `/subscriptions/subscribe` | Nueva suscripción |
| POST | `/subscriptions/:id/pause` | Pausa suscripción |
| POST | `/subscriptions/:id/resume` | Reanuda suscripción |
| POST | `/subscriptions/:id/cancel` | Cancela suscripción |
| GET | `/subscriptions/checkout/:planId` | Página checkout |

### Webhooks

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| POST | `/webhooks/payments` | Recibe notificaciones MP |

---

## Ejemplos de Uso

### 1. Pago Simple

```bash
curl -X POST http://localhost:3001/payments/create-preference \
  -H "Content-Type: application/json" \
  -d '{
    "items": [{"title": "Producto", "unitPrice": 1000, "quantity": 1}],
    "externalReference": "ORDER-123"
  }'
```

**Respuesta:**
```json
{
  "success": true,
  "preference": {
    "id": "xxx",
    "initPoint": "https://www.mercadopago.com.ar/checkout/v1/redirect?pref_id=xxx"
  }
}
```

### 2. Conectar Vendedor (OAuth)

```
GET /oauth/authorize?internalId=seller-001&redirectUrl=https://tu-app.com/dashboard
```
→ Redirige a MP para autorización
→ Retorna a tu `redirectUrl` con `?mp_status=success&mp_user_id=xxx`

### 3. Pago con Split (Marketplace)

```bash
curl -X POST http://localhost:3001/payments/create-split-preference \
  -H "Content-Type: application/json" \
  -d '{
    "sellerId": "123456789",
    "items": [{"title": "Producto del vendedor", "unitPrice": 1000, "quantity": 1}],
    "marketplaceFee": 100
  }'
```

El vendedor recibe $900, tu marketplace recibe $100.

### 4. Crear Producto

```bash
curl -X POST http://localhost:3001/products \
  -H "Content-Type: application/json" \
  -d '{
    "sellerId": "123456789",
    "title": "Curso de Programación",
    "unitPrice": 5000,
    "description": "Curso completo de 20 horas",
    "priceType": "fixed"
  }'
```

### 5. Crear Link de Pago

```bash
curl -X POST http://localhost:3001/payment-links \
  -H "Content-Type: application/json" \
  -d '{
    "sellerId": "123456789",
    "title": "Donación",
    "priceType": "customer_chooses",
    "minPrice": 100,
    "suggestedPrices": [500, 1000, 2000],
    "collectEmail": true
  }'
```

**Respuesta:**
```json
{
  "success": true,
  "link": {
    "slug": "donacion",
    "paymentUrl": "http://localhost:3001/pay/donacion"
  }
}
```

### 6. Crear Plan de Suscripción

```bash
curl -X POST http://localhost:3001/subscriptions/plans \
  -H "Content-Type: application/json" \
  -d '{
    "sellerId": "123456789",
    "name": "Plan Premium",
    "amount": 2999,
    "frequency": "monthly",
    "trialDays": 7,
    "features": ["Acceso ilimitado", "Soporte prioritario"]
  }'
```

### 7. Suscribir Usuario

```bash
curl -X POST http://localhost:3001/subscriptions/subscribe \
  -H "Content-Type: application/json" \
  -d '{
    "planId": "plan-uuid",
    "payerEmail": "cliente@email.com"
  }'
```

---

## Tipos de Precio (Payment Links)

| Tipo | Descripción | Uso |
|------|-------------|-----|
| `fixed` | Precio fijo, no modificable | Productos con precio definido |
| `variable` | Cliente elige dentro de rango | Servicios personalizados |
| `minimum` | Precio base + extra opcional | Propinas, donaciones con mínimo |
| `customer_chooses` | Cliente elige libremente | Donaciones abiertas |

## Frecuencias de Suscripción

| Valor | Descripción |
|-------|-------------|
| `daily` | Diario |
| `weekly` | Semanal |
| `monthly` | Mensual |
| `bimonthly` | Cada 2 meses |
| `quarterly` | Trimestral |
| `biannual` | Semestral |
| `yearly` | Anual |

---

## Webhooks - Escuchar Eventos

```javascript
const { webhookEvents } = require('./routes/webhooks');

// Pago aprobado
webhookEvents.on('payment.approved', (payment) => {
  console.log('Pago aprobado:', payment.id);
  // Actualizar orden, enviar email, etc.
});

// Pago rechazado
webhookEvents.on('payment.rejected', (payment) => {
  console.log('Pago rechazado:', payment.id);
});

// Cualquier evento de pago
webhookEvents.on('payment', ({ action, payment }) => {
  console.log('Evento:', action, payment.id);
});
```

---

## Flujo Split Payments

```
┌──────────┐      ┌──────────┐      ┌──────────┐
│ CLIENTE  │─────▶│ TU SAAS  │─────▶│    MP    │
│ paga $1000│      │marketplace│      │          │
└──────────┘      └──────────┘      └──────────┘
                        │                  │
                        │                  ▼
                        │           ┌──────────┐
                        │           │ VENDEDOR │
                        │           │recibe $900│
                        │           └──────────┘
                        │
                        ▼
                  ┌──────────┐
                  │ TU SAAS  │
                  │recibe $100│
                  │ (comisión)│
                  └──────────┘
```

---

## Componentes React/Next.js

### MPCheckoutButton

```tsx
import { MPCheckoutButton } from '@/mp-module/frontend';

<MPCheckoutButton
  items={[{ title: 'Producto', unitPrice: 1000, quantity: 1 }]}
  externalReference="ORDER-123"
  onSuccess={(pref) => console.log('Redirect:', pref.initPoint)}
  onError={(err) => console.error(err)}
/>
```

### MPSplitCheckoutButton

```tsx
import { MPSplitCheckoutButton } from '@/mp-module/frontend';

<MPSplitCheckoutButton
  sellerId="123456789"
  items={[{ title: 'Producto', unitPrice: 1000, quantity: 1 }]}
  marketplaceFee={100}
/>
```

### MPConnectButton

```tsx
import { MPConnectButton } from '@/mp-module/frontend';

<MPConnectButton
  internalId="seller-001"
  redirectUrl={window.location.href}
>
  Conectar Mercado Pago
</MPConnectButton>
```

### Hooks

```tsx
import { useMercadoPago, useSellers, useSellerConnection } from '@/mp-module/frontend';

// Pagos
const { checkout, splitCheckout, loading } = useMercadoPago();

// Vendedores
const { sellers, loading, refresh } = useSellers();

// Estado de conexión OAuth
const { connectionStatus } = useSellerConnection();
```

---

## Configuración en MP Developers

1. Ir a https://www.mercadopago.com.ar/developers/panel
2. Crear aplicación → **Checkout Pro** → **Marketplace**
3. Configurar **Redirect URI**: `https://tu-backend.com/oauth/callback`
4. Copiar credenciales al `.env`
5. (Opcional) Configurar webhook: `https://tu-backend.com/webhooks/payments`

---

## Notas Importantes

- **HTTPS obligatorio** para OAuth en producción (usar ngrok en desarrollo)
- **Tokens expiran** cada 6 horas, el sistema los renueva automáticamente
- **Webhook URL** debe ser pública para recibir notificaciones
- Los datos se persisten en archivos JSON en `/data` (cambiar a DB en producción)

---

## Archivos de Documentación

- **README.md** - Esta documentación completa
- **[INTEGRACION.md](./INTEGRACION.md)** - Guía rápida paso a paso

---

## Licencia

MIT
#   m o d u l o - m p  
 #   m o d u l o - m p  
 #   m o d u l o - m p  
 #   m o d u l o - m p  
 