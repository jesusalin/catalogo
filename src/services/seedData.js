/**
 * Datos de ejemplo para el Seeder. Fotos de Unsplash (licencia libre de uso comercial).
 * Reemplázalas desde el panel por fotos reales de tus prendas.
 */
const U = (id, w = 900) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;

const ROPA = ['XS', 'S', 'M', 'L', 'XL'];
const PANT = ['28', '30', '32', '34', '36'];
const CALZ = ['38', '39', '40', '41', '42', '43'];

const stockOf = (sizes, base) => Object.fromEntries(sizes.map((s, i) => [s, Math.max(0, base - Math.abs(2 - i) * 2)]));

export const SEED_SIZES = [
  ...['XS', 'S', 'M', 'L', 'XL', 'XXL'].map((label, i) => ({ id: `ropa-${label.toLowerCase()}`, label, group: 'ropa', order: i + 1 })),
  ...PANT.map((label, i) => ({ id: `pantalon-${label}`, label, group: 'ropa', order: 10 + i })),
  ...CALZ.map((label, i) => ({ id: `calzado-${label}`, label, group: 'calzado', order: 20 + i })),
  { id: 'unica', label: 'ÚNICA', group: 'unica', order: 30 },
];

export const SEED_CATEGORIES = [
  { id: 'polos', name: 'Polos', slug: 'polos', description: 'Básicos y estampados de algodón para todos los días.', image: U('1489987707025-afc232f7ea0f', 700), order: 1, active: true },
  { id: 'poleras', name: 'Poleras', slug: 'poleras', description: 'Hoodies oversize y abrigadoras con estilo urbano.', image: U('1556821840-3a63f95609a7', 700), order: 2, active: true },
  { id: 'casacas', name: 'Casacas', slug: 'casacas', description: 'Denim, bomber y más para cualquier clima.', image: U('1611312449408-fcece27cdbb7', 700), order: 3, active: true },
  { id: 'jeans', name: 'Jeans', slug: 'jeans', description: 'Mom fit, slim y destroyed: encuentra tu corte.', image: U('1542272604-787c3835535d', 700), order: 4, active: true },
  { id: 'vestidos', name: 'Vestidos', slug: 'vestidos', description: 'Elegantes, frescos y para cada ocasión.', image: U('1571924848943-25c2c95bbb4b', 700), order: 5, active: true },
  { id: 'zapatillas', name: 'Zapatillas', slug: 'zapatillas', description: 'Sneakers urbanos y clásicos que nunca fallan.', image: U('1542291026-7eec264c27ff', 700), order: 6, active: true },
  { id: 'accesorios', name: 'Accesorios', slug: 'accesorios', description: 'Gorras y detalles que completan tu outfit.', image: U('1588850561407-ed78c282e89b', 700), order: 7, active: true },
];

const c = (name, hex) => ({ name, hex });

const P = (id, categoryId, name, gender, price, salePrice, imgs, colors, sizes, base, flags, shortDescription, description) => ({
  id,
  name,
  slug: id,
  categoryId,
  gender,
  price,
  salePrice,
  images: imgs.map((i) => U(i)),
  colors,
  stock: stockOf(sizes, base),
  featured: flags.includes('featured'),
  isNew: flags.includes('new'),
  active: true,
  tags: [],
  shortDescription,
  description,
  soldCount: 0,
});

export const SEED_PRODUCTS = [
  P('polo-oversize-essential-negro', 'polos', 'Polo Oversize Essential Negro', 'unisex', 59.9, 49.9,
    ['1583743814966-8936f5b7be1a', '1618354691373-d851c5c3a990'], [c('Negro', '#111111')], ROPA, 12, ['featured'],
    'Corte oversize en algodón peinado 30/1, caída perfecta.',
    'Nuestro básico más vendido: polo oversize de algodón peinado 30/1, cuello reforzado y costuras dobles.\nIdeal para combinar con jeans o joggers.'),
  P('polo-basico-blanco-premium', 'polos', 'Polo Básico Blanco Premium', 'hombre', 49.9, null,
    ['1581655353564-df123a1eb820', '1521572163474-6864f9cf17ab'], [c('Blanco', '#f5f5f5')], ROPA, 15, [],
    'El blanco que todo clóset necesita.', 'Polo clásico de algodón pima, suave y fresco. Corte regular fit.'),
  P('polo-estampado-cat-club', 'polos', 'Polo Estampado Cat Club', 'unisex', 54.9, null,
    ['1576566588028-4147f3842f27'], [c('Blanco', '#f5f5f5')], ROPA, 9, ['new'],
    'Estampado divertido en serigrafía de alta duración.', 'Polo con estampado exclusivo Cat Club. Tinta de alta resistencia al lavado.'),
  P('polo-pink-summer', 'polos', 'Polo Pink Summer', 'hombre', 49.9, 39.9,
    ['1622470953794-aa9c70b0fb9d'], [c('Rosa', '#f4a7b9')], ROPA, 8, [],
    'Color de temporada para destacar.', 'Polo en tono rosa pastel, algodón ligero perfecto para el verano limeño.'),
  P('polo-organico-verde', 'polos', 'Polo Algodón Orgánico Verde', 'unisex', 59.9, null,
    ['1759572095329-1dcf9522762b', '1759572095384-1a7e646d0d4f'], [c('Verde menta', '#b9d8c2'), c('Negro', '#111111')], ROPA, 10, ['new'],
    'Algodón orgánico certificado, suave y sostenible.', 'Polo de algodón orgánico, teñido con procesos de bajo impacto. Disponible en verde menta y negro.'),

  P('polera-hoodie-gris-urban', 'poleras', 'Polera Hoodie Gris Urban', 'unisex', 119.9, 99.9,
    ['1556821840-3a63f95609a7', '1564557287817-3785e38ec1f5'], [c('Gris jaspe', '#9a9a9a')], ROPA, 10, ['featured'],
    'Franela perchada por dentro, capucha doble.', 'Polera hoodie de franela perchada 320 g, capucha con forro doble, bolsillo canguro y puños acanalados.'),
  P('polera-black-street', 'poleras', 'Polera Black Street', 'unisex', 129.9, null,
    ['1579572331145-5e53b299c64e', '1680292783974-a9a336c10366'], [c('Negro', '#111111')], ROPA, 11, [],
    'Negra total, el must del streetwear.', 'Polera negra de corte relajado con detalles bordados. Abrigadora y resistente.'),
  P('polera-mostaza-bold', 'poleras', 'Polera Mostaza Bold', 'hombre', 119.9, null,
    ['1609873814058-a8928924184a'], [c('Mostaza', '#d9a521')], ROPA, 7, ['new'],
    'Color vibrante para outfits con carácter.', 'Polera en color mostaza con bloque negro. Franela premium.'),
  P('polera-butterfly-verde', 'poleras', 'Polera Butterfly Verde', 'mujer', 129.9, null,
    ['1685354218016-3899c9ef79ad', '1685354217981-26c14a211bf8'], [c('Verde', '#6b8f5e')], ROPA, 9, ['featured'],
    'Estampado de mariposa en la espalda.', 'Polera femenina con estampado de mariposa, corte oversize y tela suave al tacto.'),
  P('polera-camel-oversize', 'poleras', 'Polera Camel Oversize', 'unisex', 139.9, null,
    ['1578768079052-aa76e52ff62e'], [c('Camel', '#a0785a')], ROPA, 6, [],
    'Tono tierra elegante y versátil.', 'Polera oversize color camel, ideal para looks monocromáticos.'),

  P('casaca-denim-clasica', 'casacas', 'Casaca Denim Clásica', 'unisex', 179.9, 149.9,
    ['1611312449408-fcece27cdbb7', '1527016021513-b09758b777bd'], [c('Azul denim', '#4a6fa5')], ROPA, 8, ['featured'],
    'Denim 12 oz con botones metálicos.', 'La casaca de jean que nunca pasa de moda: denim rígido 12 oz, botones metálicos y bolsillos de parche.'),
  P('casaca-denim-washed', 'casacas', 'Casaca Denim Washed', 'hombre', 189.9, null,
    ['1543076447-215ad9ba6923', '1555583743-991174c11425'], [c('Celeste lavado', '#8aa9c9')], ROPA, 6, ['new'],
    'Lavado vintage, look desgastado.', 'Casaca de jean con lavado vintage y acabado desgastado a mano.'),
  P('casaca-bomber-orange', 'casacas', 'Casaca Bomber Orange', 'hombre', 199.9, null,
    ['1578854955076-970394ef2512'], [c('Naranja', '#e8742a')], ROPA, 5, [],
    'Bomber acolchada y ligera.', 'Casaca bomber con relleno ligero, cierre metálico y puños elasticados.'),

  P('jean-mom-fit-celeste', 'jeans', 'Jean Mom Fit Celeste', 'mujer', 139.9, null,
    ['1602293589930-45aad59ba3ab', '1598554747436-c9293d6a588f'], [c('Celeste', '#9cb7d4')], PANT, 10, ['featured'],
    'Tiro alto y pierna relajada.', 'Jean mom fit de tiro alto, denim con 1% de elastano para mayor comodidad.'),
  P('jean-slim-azul-oscuro', 'jeans', 'Jean Slim Azul Oscuro', 'hombre', 149.9, 119.9,
    ['1714143136372-ddaf8b606da7', '1542272604-787c3835535d'], [c('Azul oscuro', '#1f3352')], PANT, 12, [],
    'Slim fit stretch para todo el día.', 'Jean slim fit en azul oscuro, denim stretch que se adapta a tu cuerpo.'),
  P('jean-destroyed-street', 'jeans', 'Jean Destroyed Street', 'unisex', 159.9, null,
    ['1787682912838-4d0edf47cfbe', '1582552938357-32b906df40cb'], [c('Azul medio', '#5577a0')], PANT, 7, ['new'],
    'Rasgados a mano, actitud total.', 'Jean con rasgados hechos a mano y lavado medio. Corte straight.'),

  P('vestido-blanco-lino', 'vestidos', 'Vestido Blanco Lino', 'mujer', 169.9, null,
    ['1571924848943-25c2c95bbb4b', '1610312774212-6bde94e8c0b0'], [c('Blanco', '#f5f5f5')], ROPA, 7, ['featured'],
    'Lino fresco con caída natural.', 'Vestido de lino sin mangas, fresco y elegante. Perfecto para días de sol.'),
  P('vestido-floral-verano', 'vestidos', 'Vestido Floral Verano', 'mujer', 149.9, 119.9,
    ['1762154057377-cc9d3dd6900c'], [c('Floral', '#c98fa4')], ROPA, 8, ['new'],
    'Estampado floral y tela ligera.', 'Vestido con estampado floral, tirantes regulables y falda con vuelo.'),
  P('vestido-negro-noche', 'vestidos', 'Vestido Negro Noche', 'mujer', 199.9, null,
    ['1603122630570-7fd434d470d0', '1586396847415-2c76ae7e79fc'], [c('Negro', '#111111')], ROPA, 5, [],
    'El little black dress perfecto.', 'Vestido negro de tirantes finos, satinado, ideal para eventos de noche.'),

  P('zapatillas-red-runner', 'zapatillas', 'Zapatillas Red Runner', 'unisex', 289.9, 249.9,
    ['1542291026-7eec264c27ff'], [c('Rojo', '#d62828')], CALZ, 6, ['featured'],
    'Amortiguación ligera para la ciudad.', 'Zapatillas urbanas con suela de espuma ligera y upper de malla transpirable.'),
  P('zapatillas-street-white', 'zapatillas', 'Zapatillas Street White', 'unisex', 259.9, null,
    ['1600185365483-26d7a4cc7519', '1608231387042-66d1773070a5'], [c('Blanco', '#f5f5f5')], CALZ, 8, ['new'],
    'Blancas, limpias y combinables.', 'Sneakers blancos de cuero sintético con perforaciones laterales.'),
  P('zapatillas-retro-pastel', 'zapatillas', 'Zapatillas Retro Pastel', 'mujer', 239.9, null,
    ['1595950653106-6c9ebd614d3a'], [c('Pastel', '#c7b8e8')], CALZ, 5, [],
    'Colores pastel con vibra retro.', 'Zapatillas retro en tonos pastel con cordones blancos.'),
  P('zapatillas-classic-black', 'zapatillas', 'Zapatillas Classic Black', 'hombre', 279.9, null,
    ['1543508282-6319a3e2621f'], [c('Negro', '#111111')], CALZ, 7, [],
    'Cuero negro clásico.', 'Zapatillas de cuero negro con detalle blanco, suela de goma antideslizante.'),

  P('gorra-clasica-blanca', 'accesorios', 'Gorra Clásica Blanca', 'unisex', 59.9, null,
    ['1588850561407-ed78c282e89b', '1592367630397-65872fe016e9'], [c('Blanco', '#f5f5f5')], ['ÚNICA'], 15, [],
    'Ajustable, visera curva.', 'Gorra de algodón con correa ajustable metálica.'),
  P('gorra-trucker-black-white', 'accesorios', 'Gorra Trucker Black & White', 'unisex', 64.9, null,
    ['1678721938524-1a3ee398de2a'], [c('Negro/Blanco', '#333333')], ['ÚNICA'], 12, ['new'],
    'Malla trasera transpirable.', 'Gorra trucker con frente de espuma y malla trasera, cierre snapback.'),
  P('gorra-gris-logo', 'accesorios', 'Gorra Gris Logo', 'unisex', 54.9, 44.9,
    ['1521369909029-2afed882baee', '1737438696465-516c17c5e0f8'], [c('Gris', '#8d8d8d')], ['ÚNICA'], 10, [],
    'Logo bordado frontal.', 'Gorra gris con logo bordado, visera curva y ajuste trasero.'),
];
