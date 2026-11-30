# EARK Store · Catálogo de ropa (React + Firebase)

Tienda pública (catálogo, carrito, favoritos, checkout con Yape/Plin/transferencia/contra entrega, seguimiento de pedidos)
y panel administrativo (productos, tallas, categorías, pedidos con control de stock, administradores y datos de ejemplo).

**Requisitos:** Node.js 18 o superior · un proyecto de Firebase (plan gratuito Spark es suficiente).

## 1. Instalar

```bash
npm install
```

## 2. Conectar tu proyecto de Firebase (`catalogo-de-ropa-web`)

1. **App web:** ✅ ya la registraste.
2. **Configuración:** ✅ **ya viene lista** en el archivo `.env` (app web `1:578628928572:web:3eebd82b…`).
   Si algún día creas otra app web, reemplaza esos valores (plantilla en `.env.example`) y reinicia `npm run dev`.
   > En Windows el archivo `.env` puede verse sin nombre o quedar oculto: no lo borres.
3. **Activar Authentication:** *Compilación → Authentication → Comenzar → Correo electrónico/contraseña → Habilitar*.
4. **Crear Firestore:** *Compilación → Firestore Database → Crear base de datos* → modo **producción** → ubicación `southamerica-east1` (São Paulo, la más cercana a Lima).
5. **Publicar las reglas:** en *Firestore → Reglas*, borra todo, pega el contenido de `firestore.rules` y pulsa **Publicar**.
   (O con la CLI: `npm i -g firebase-tools && firebase login && firebase deploy --only firestore:rules`).

> No hace falta crear índices ni activar Storage: las imágenes van por URL.

## 3. Ejecutar

```bash
npm run dev
```

Abre http://localhost:5173 y luego:

1. **Crea tu cuenta** en *Registrarse* (será la cuenta administradora).
2. Entra a **http://localhost:5173/admin/setup** → *Convertirme en administrador* (solo funciona una vez; después agregas más admins desde el panel).
3. En **Datos de ejemplo** pulsa **Cargar datos de ejemplo** (Seeder): crea 7 categorías, tallas y 26 productos con fotos. Puedes ejecutarlo varias veces sin duplicar nada.

¡Listo! La tienda ya muestra productos y puedes gestionar todo desde `/admin`.

## Cómo funcionan los pedidos

1. El cliente compra → el pedido queda **Pendiente** (los precios se recalculan desde Firestore, nunca desde el navegador).
2. Si pagó por Yape/Plin, ingresa su **N° de operación** → pasa a **Por verificar**.
3. En *Admin → Pedidos* verificas el pago y pulsas **Confirmar pago**: el **stock se descuenta** por talla.
   Si luego lo cancelas, el stock **se devuelve** automáticamente.
4. **Enviado → Entregado.** El cliente sigue su pedido en *Rastrear pedido* con su código y correo.

Tus datos de contacto, pagos (Yape/Plin), redes y delivery están en `src/config/store.js`; el QR de Yape en `public/img/yape-qr.jpg`.

## Publicar en internet (opcional)

```bash
npm run build
firebase deploy            # sube reglas + la carpeta dist a Firebase Hosting
```

## Estructura

```
src/
  firebaseConfig.js     conexión a Firebase (lee .env)
  config/               datos de la tienda y contenido del inicio
  services/             catálogo, pedidos, auth, seeder (acceso a Firestore)
  context/ hooks/       carrito, favoritos, sesión, toasts
  components/ pages/    tienda pública
  admin/                panel administrativo (se carga solo para admins)
  styles/               tema negro/dorado y animaciones
firestore.rules         reglas de seguridad
test/                   pruebas E2E con Firebase simulado (opcional)
```

## Pruebas automáticas (opcional)

Simulan Firebase en memoria (con las mismas validaciones de las reglas) y recorren todo el flujo en un navegador:

```bash
npm i -D playwright && npx playwright install chromium
npm run test:server        # terminal 1
npm run test:e2e           # terminal 2
```

## Problemas comunes

| Mensaje | Solución |
|---|---|
| Banner amarillo "Firebase no está configurado" | Falta `.env` o tiene valores de ejemplo. Reinicia `npm run dev` después de editarlo. |
| "No tienes permiso…" al cargar datos | Publica `firestore.rules` y entra primero a `/admin/setup`. |
| `auth/operation-not-allowed` al registrarte | Activa *Correo electrónico/contraseña* en Authentication. |
| Las imágenes no cargan | Revisa que la URL empiece con `https://` y sea pública. |
