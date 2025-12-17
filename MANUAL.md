# Manual de Uso - Módulo Mercado Pago

Manual para el equipo sobre cómo funciona el sistema de pagos.

---

## ¿Qué es este módulo?

Es el sistema que permite a **nuestro SaaS** procesar pagos a través de Mercado Pago, funcionando como un **marketplace**. Esto significa que:

- Las **empresas clientes** (vendedores) conectan su cuenta de MP a nuestra plataforma
- Los **clientes finales** pagan a través de nuestra plataforma
- **Nosotros cobramos una comisión** automática de cada venta

---

## Los 3 Actores del Sistema

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                 │
│   👤 CLIENTE FINAL          🏢 EMPRESA CLIENTE       🚀 NOSOTROS  │
│   (comprador)               (vendedor)              (SaaS)      │
│                                                                 │
│   • Paga productos          • Conecta su MP         • Cobramos  │
│   • Usa links de pago       • Crea productos          comisión  │
│   • Se suscribe             • Crea links de pago    • Damos la  │
│                             • Crea planes             plataforma│
│                             • Recibe el dinero                  │
│                               (menos comisión)                  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Flujo Interno (Nuestro SaaS)

### 1. Iniciar el servidor

```bash
cd mp-module/backend
npm start
```

El servidor corre en `http://localhost:3001`

### 2. Verificar que funciona

Abrir en el navegador: `http://localhost:3001/health`

Debe mostrar: `{"status":"ok"}`

### 3. Ver todos los endpoints disponibles

Abrir: `http://localhost:3001/`

---

## Flujo de la Empresa Cliente (Vendedor)

### Paso 1: Conectar su cuenta de Mercado Pago

La empresa debe autorizar que nuestra plataforma pueda procesar pagos en su nombre.

**Cómo funciona:**
1. En nuestro frontend, la empresa hace clic en "Conectar Mercado Pago"
2. Se redirige a MP donde inicia sesión y autoriza
3. Vuelve a nuestra app ya conectado

**URL de conexión:**
```
http://localhost:3001/oauth/authorize?internalId=EMPRESA-001&redirectUrl=http://tu-frontend.com/dashboard
```

- `internalId`: ID de la empresa en nuestro sistema
- `redirectUrl`: A dónde volver después de conectar

**Resultado:** La empresa queda guardada en nuestro sistema con su `sellerId` (ID de MP).

### Paso 2: Ver empresas conectadas

```
GET http://localhost:3001/sellers
```

Muestra todas las empresas que conectaron su MP.

### Paso 3: La empresa crea sus productos

```bash
POST http://localhost:3001/products
{
  "sellerId": "123456789",      # ID de MP de la empresa
  "title": "Curso de Marketing",
  "unitPrice": 5000,
  "description": "Curso completo de 10 horas"
}
```

### Paso 4: La empresa crea links de pago

Los links de pago son URLs que la empresa puede compartir con sus clientes.

```bash
POST http://localhost:3001/payment-links
{
  "sellerId": "123456789",
  "title": "Consultoría 1 hora",
  "unitPrice": 3000,
  "priceType": "fixed"
}
```

**Respuesta:**
```json
{
  "link": {
    "paymentUrl": "http://localhost:3001/pay/consultoria-1-hora"
  }
}
```

La empresa comparte ese link con sus clientes.

### Paso 5: La empresa crea planes de suscripción

Para cobros recurrentes (mensuales, anuales, etc.):

```bash
POST http://localhost:3001/subscriptions/plans
{
  "sellerId": "123456789",
  "name": "Membresía Premium",
  "amount": 2999,
  "frequency": "monthly",
  "features": ["Acceso ilimitado", "Soporte prioritario"]
}
```

---

## Flujo del Cliente Final (Comprador)

### Opción A: Pago por Link

1. El cliente recibe un link de la empresa: `http://localhost:3001/pay/consultoria-1-hora`
2. Abre el link y ve la página de pago
3. Ingresa su email y hace clic en "Pagar"
4. Es redirigido a Mercado Pago
5. Paga con tarjeta, transferencia, etc.
6. Vuelve a la página de éxito

### Opción B: Suscripción

1. El cliente accede a: `http://localhost:3001/subscriptions/checkout/{planId}`
2. Ve los detalles del plan
3. Ingresa su email y hace clic en "Suscribirme"
4. Es redirigido a Mercado Pago
5. Autoriza el cobro recurrente
6. Queda suscrito

### Opción C: Pago desde nuestra app

Desde el frontend de nuestra app, se llama a:

```bash
POST http://localhost:3001/payments/create-split-preference
{
  "sellerId": "123456789",
  "items": [{"title": "Producto", "unitPrice": 1000, "quantity": 1}]
}
```

Respuesta con `initPoint` → redirigir al cliente ahí.

---

## ¿Cómo se reparte el dinero?

Cuando un cliente paga $1000:

```
┌────────────────────────────────────────┐
│           CLIENTE PAGA $1000           │
└────────────────────────────────────────┘
                    │
                    ▼
┌────────────────────────────────────────┐
│           MERCADO PAGO                 │
│         (procesa el pago)              │
└────────────────────────────────────────┘
                    │
        ┌───────────┴───────────┐
        ▼                       ▼
┌───────────────┐       ┌───────────────┐
│   EMPRESA     │       │   NOSOTROS    │
│   CLIENTE     │       │   (SaaS)      │
│               │       │               │
│  Recibe $900  │       │ Recibe $100   │
│   (90%)       │       │  (10%)        │
└───────────────┘       └───────────────┘
```

La comisión se configura en `.env`:
```
MARKETPLACE_FEE_PERCENT=10
```

---

## Tipos de Precio para Links

| Tipo | Qué hace | Ejemplo |
|------|----------|---------|
| `fixed` | Precio fijo, no se puede cambiar | Producto $1000 |
| `variable` | El cliente elige entre un mínimo y máximo | Entre $500 y $5000 |
| `minimum` | Precio base + propina opcional | Mínimo $1000, puede pagar más |
| `customer_chooses` | El cliente pone el monto que quiera | Donaciones |

---

## Tipos de Suscripción

| Frecuencia | Descripción |
|------------|-------------|
| `daily` | Cobra todos los días |
| `weekly` | Cobra cada semana |
| `monthly` | Cobra cada mes |
| `quarterly` | Cobra cada 3 meses |
| `yearly` | Cobra cada año |

---

## Comandos Útiles

### Ver todas las empresas conectadas
```bash
curl http://localhost:3001/sellers
```

### Ver todos los productos
```bash
curl http://localhost:3001/products
```

### Ver todos los links de pago
```bash
curl http://localhost:3001/payment-links
```

### Ver todos los planes de suscripción
```bash
curl http://localhost:3001/subscriptions/plans
```

### Ver todas las suscripciones activas
```bash
curl http://localhost:3001/subscriptions
```

### Ejecutar tests
```bash
cd mp-module/backend
node test-endpoints.js
```

---

## Páginas HTML Automáticas

El módulo genera páginas de pago automáticamente:

| URL | Qué muestra |
|-----|-------------|
| `/pay/{slug}` | Página de pago para un link |
| `/subscriptions/checkout/{planId}` | Página para suscribirse a un plan |

Estas páginas ya tienen diseño y funcionan solas. El cliente final solo tiene que completar sus datos y pagar.

---

## Webhooks (Notificaciones)

Cuando un pago se completa, MP nos avisa automáticamente.

En el código podemos escuchar estos eventos:

```javascript
const { webhookEvents } = require('./routes/webhooks');

// Cuando un pago es aprobado
webhookEvents.on('payment.approved', (payment) => {
  console.log('¡Pago recibido!', payment.id);
  // Aquí: enviar email, activar servicio, etc.
});

// Cuando un pago es rechazado
webhookEvents.on('payment.rejected', (payment) => {
  console.log('Pago rechazado', payment.id);
});
```

---

## Resumen Visual

```
                    NUESTRO SAAS
                         │
         ┌───────────────┼───────────────┐
         │               │               │
         ▼               ▼               ▼
    ┌─────────┐    ┌─────────┐    ┌─────────┐
    │ Empresa │    │ Empresa │    │ Empresa │
    │    A    │    │    B    │    │    C    │
    └────┬────┘    └────┬────┘    └────┬────┘
         │               │               │
    ┌────┴────┐    ┌────┴────┐    ┌────┴────┐
    │Productos│    │  Links  │    │ Planes  │
    │  Links  │    │         │    │  Subs   │
    │ Planes  │    │         │    │         │
    └────┬────┘    └────┬────┘    └────┬────┘
         │               │               │
         ▼               ▼               ▼
    ┌─────────────────────────────────────────┐
    │           CLIENTES FINALES              │
    │  (pagan a través de Mercado Pago)       │
    └─────────────────────────────────────────┘
```

---

## ¿Dudas?

- **Documentación técnica completa:** [README.md](./README.md)
- **Guía de integración:** [INTEGRACION.md](./INTEGRACION.md)
