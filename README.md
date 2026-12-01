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

## Roles del equipo

El primer usuario que entra a `/admin/setup` queda como **Dueño**. Desde *Admin → Equipo y roles* el dueño agrega personas (deben estar registradas) y les asigna un rol:

| Rol | Puede |
|---|---|
| **Dueño** | Todo, incluido gestionar el equipo y sus roles |
| **Administrador** | Catálogo (productos, categorías, tallas), pedidos y reclamos |
| **Vendedor** | Ver pedidos y cambiar su estado (solo mueve el stock al confirmar/cancelar) |
| **Soporte** | Atender reclamos y ver pedidos |

Los permisos los hacen cumplir `firestore.rules` (el menú del panel solo oculta lo que no corresponde).
Los administradores creados antes de esta versión (sin campo `role`) se tratan como **Dueño**.

## Usuarios de ejemplo (seeder)

Crea las cuentas del equipo y un cliente de prueba directamente en Firebase (Authentication + Firestore):

```bash
npm i -D firebase-admin
# Consola Firebase → Configuración del proyecto → Cuentas de servicio → "Generar nueva clave privada"
# guarda el archivo como scripts/serviceAccountKey.json (ya está en .gitignore)
npm run seed:users
```

| Correo | Contraseña | Rol |
|---|---|---|
| admin@gmail.com | admin123 | Dueño |
| administrador@gmail.com | admin123 | Administrador |
| vendedor@gmail.com | vendedor123 | Vendedor |
| soporte@gmail.com | soporte123 | Soporte |
| cliente@gmail.com | cliente123 | Cliente |

Se puede ejecutar varias veces (no duplica). Cambia la lista en `scripts/seed-users.mjs`. Son contraseñas de demostración: cámbialas antes de usar la tienda en serio.

## Reclamos

Cuando un pedido está *Confirmado*, *En camino* o *Entregado*, el cliente puede reportar un problema desde la página de su pedido
(no llegó, llegó dañado, producto/talla equivocada, incompleto u otro), con un enlace opcional a una foto. Hay un reclamo por pedido.
Soporte, Administrador o Dueño lo atienden en *Admin → Reclamos*: lo toman (*En revisión*), responden y lo cierran (*Resuelto* o *Rechazado*).
El cliente ve el estado y las respuestas en la página de su pedido.

> Después de actualizar el código, vuelve a **publicar `firestore.rules`** en la consola de Firebase.

## Novedades (diciembre 2026)

### Pasos después de actualizar
1. `npm install` y luego `npm run build`.
2. `firebase deploy` (publica la página **y** las reglas nuevas de `firestore.rules`).
3. Entra al panel como Dueño → *Datos de ejemplo* → **Proteger pedidos antiguos** (una sola vez).
4. Opcional: completa en `.env` las variables de EmailJS y Cloudinary (ver `.env.example`).

### Privacidad de los pedidos
El pedido público (`orders/{código}`) ya no guarda nombre, correo, celular, dirección ni notas. Esos datos están en
`orderContacts/{código}`, que solo pueden leer el equipo y el dueño de la cuenta que compró. Para rastrear como invitado
se compara la huella SHA-256 del correo (`emailHash`).

### Reglas más estrictas
- El delivery debe ser exactamente S/ 5.00 (si cambias `STORE.delivery.costCents`, cambia también `firestore.rules`).
- Todo pedido nuevo debe crearse junto con sus datos de contacto.

### Stock
Antes de pagar se vuelve a revisar el stock: si otro cliente compró la última unidad, la página del pedido pide no pagar
y escribir por WhatsApp. El panel marca los pedidos "Sin stock suficiente".
(Una reserva real de stock necesitaría Cloud Functions, que exigen el plan de pago de Firebase.)

### Avisos
- Contadores en el menú del panel (pedidos por atender, reclamos con novedades), actualizados cada minuto.
- Campana en la barra superior: activa notificaciones del navegador mientras el panel esté abierto.
- Botón para avisar al cliente por WhatsApp al actualizar un reclamo.
- Correos automáticos con EmailJS (opcional): pedido nuevo, cambio de estado, reclamo nuevo y respuestas.

### Reclamos
El cliente puede responder en su reclamo mientras esté *Abierto* o *En revisión*. El panel marca "Cliente respondió".

### Fotos
Con Cloudinary configurado aparece **Subir foto** en el formulario de productos y en los reclamos.

### Reportes (Dueño y Administrador)
*Admin → Reportes*: ventas por día o mes, ticket promedio, cancelaciones, productos y tallas más vendidos, ventas por
método de pago y distrito, reclamos por tipo y estado, tiempos de respuesta y resolución. Exporta a Excel (.csv).

### Otras mejoras
- Vista previa al compartir el enlace (Open Graph) con `public/img/og-cover.png`.
- Correo de verificación al registrarse y aviso en *Mi cuenta* para reenviarlo.
- Paginación en pedidos, productos, reclamos y clientes del panel.
- Seeder: `npm run seed:users -- --remove` borra las cuentas de demostración; `SEED_PASSWORD=...` cambia sus contraseñas.

### Inventario (kardex)
*Admin → Inventario (kardex)*: cada cambio de stock queda registrado (fecha, producto, talla, tipo, cantidad,
stock antes → después, motivo, pedido y usuario). Se registra solo al confirmar/cancelar pedidos y al editar el stock
de un producto; dueño y administrador también registran **entradas**, **salidas** y **ajustes por conteo físico**.
Los movimientos no se pueden editar ni borrar (lo impiden las reglas). Filtros por producto, tipo y periodo; exporta a Excel.
El vendedor puede consultarlo; soporte no.

### Reseñas
Los clientes con cuenta califican (1 a 5 estrellas + comentario) los productos de sus pedidos **entregados**:
desde la página del producto o con el botón *★ Calificar* en *Mi cuenta*. Una reseña por producto y pedido, con la marca
"Compra verificada" y el nombre abreviado (Ana P.). Soporte, administrador y dueño las moderan en *Admin → Reseñas*
(ocultar/publicar y responder públicamente).
Para que los pedidos anteriores también se puedan reseñar, vuelve a pulsar **Proteger pedidos antiguos** en *Datos de ejemplo*.

### Pruebas
`npm run test:integration` ejecuta 65 pruebas (roles, privacidad, delivery, stock, reclamos, kardex, reseñas, migración y reportes)
contra la réplica de las reglas, sin navegador.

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
