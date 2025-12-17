# Guía de Integración SaaS - MP Module

Guía rápida para integrar el módulo de Mercado Pago en tu aplicación SaaS.

---

## Paso 1: Configurar MP Developers

1. Ir a **https://www.mercadopago.com.ar/developers/panel**
2. Crear nueva aplicación:
   - Nombre: `Tu App`
   - Producto: **Checkout Pro**
   - Modelo: **Marketplace** (para cobrar comisiones)
3. Guardar las credenciales:
   - `Client ID`
   - `Client Secret`
   - `Access Token`
   - `Public Key`

---

## Paso 2: Instalar el Módulo

```bash
# Copiar la carpeta mp-module a tu proyecto
cd mp-module/backend

# Instalar dependencias
npm install

# Crear archivo de configuración
cp .env.example .env
```

---

## Paso 3: Configurar Credenciales

Editar `mp-module/backend/.env`:

```env
MP_ACCESS_TOKEN=APP_USR-xxx-xxx
MP_PUBLIC_KEY=APP_USR-xxx
MP_CLIENT_ID=123456789
MP_CLIENT_SECRET=xxx

APP_URL=http://localhost:3001
FRONTEND_URL=http://localhost:3000
PORT=3001

MARKETPLACE_FEE_PERCENT=10
```

---

## Paso 4: Iniciar el Servidor

```bash
npm start
```

Verificar en: http://localhost:3001/health

---

## Paso 5: Conectar Vendedores

Los vendedores de tu plataforma deben conectar su cuenta de MP:

```
Tu Frontend → Botón "Conectar MP" → Redirige a:
GET http://localhost:3001/oauth/authorize?internalId=SELLER-001&redirectUrl=http://tu-app.com/dashboard
```

El vendedor autoriza en MP y vuelve a tu app con:
```
http://tu-app.com/dashboard?mp_status=success&mp_user_id=123456789
```

Guardar el `mp_user_id` como `sellerId` del vendedor.

---

## Paso 6: Crear Productos (Opcional)

```bash
curl -X POST http://localhost:3001/products \
  -H "Content-Type: application/json" \
  -d '{
    "sellerId": "123456789",
    "title": "Mi Producto",
    "unitPrice": 1000
  }'
```

---

## Paso 7: Crear Links de Pago

El vendedor puede crear links para compartir:

```bash
curl -X POST http://localhost:3001/payment-links \
  -H "Content-Type: application/json" \
  -d '{
    "sellerId": "123456789",
    "title": "Servicio de Consultoría",
    "unitPrice": 5000,
    "priceType": "fixed"
  }'
```

Respuesta:
```json
{
  "link": {
    "paymentUrl": "http://localhost:3001/pay/servicio-de-consultoria"
  }
}
```

El vendedor comparte ese link con sus clientes.

---

## Paso 8: Crear Planes de Suscripción

```bash
curl -X POST http://localhost:3001/subscriptions/plans \
  -H "Content-Type: application/json" \
  -d '{
    "sellerId": "123456789",
    "name": "Plan Mensual",
    "amount": 2999,
    "frequency": "monthly"
  }'
```

Página de suscripción: `http://localhost:3001/subscriptions/checkout/{planId}`

---

## Flujo del Cliente Final

```
1. CLIENTE ve producto/servicio en tu plataforma
         ↓
2. CLIENTE hace clic en "Pagar" o abre link de pago
         ↓
3. CLIENTE es redirigido a Mercado Pago
         ↓
4. CLIENTE paga con tarjeta, transferencia, etc.
         ↓
5. MP procesa el pago con Split Payment:
   - VENDEDOR recibe 90%
   - TU SAAS recibe 10% (comisión)
         ↓
6. CLIENTE vuelve a tu app (success/failure URL)
         ↓
7. TU BACKEND recibe webhook de confirmación
```

---

## Resumen de Endpoints Principales

| Acción | Endpoint |
|--------|----------|
| Conectar vendedor | `GET /oauth/authorize` |
| Crear producto | `POST /products` |
| Crear link de pago | `POST /payment-links` |
| Crear plan suscripción | `POST /subscriptions/plans` |
| Pago simple | `POST /payments/create-preference` |
| Pago con split | `POST /payments/create-split-preference` |

---

## Producción

Para producción necesitás:

1. **HTTPS** - Usar certificado SSL o servicio como Vercel/Railway
2. **Redirect URI** - Actualizar en MP Developers: `https://tu-api.com/oauth/callback`
3. **Webhook** - Configurar: `https://tu-api.com/webhooks/payments`
4. **Base de datos** - Reemplazar persistencia JSON por PostgreSQL/MongoDB

---

## Soporte

- Documentación completa: [README.md](./README.md)
- MP Developers: https://www.mercadopago.com.ar/developers/es/docs
