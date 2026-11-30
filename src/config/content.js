const U = (id, w = 1800) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;

/** Diapositivas del carrusel principal (cambian cada 3 segundos). */
export const HERO_SLIDES = [
  {
    image: U('1523398002811-999ca8dec234'),
    kicker: 'Nueva colección',
    title: 'Viste tu actitud',
    text: 'Streetwear con personalidad. Prendas que hablan por ti en cada paso.',
    cta: { label: 'Ver colección', to: '/catalogo' },
  },
  {
    image: U('1614699745279-2c61bd9d46b5'),
    kicker: 'Denim season',
    title: 'Casacas y jeans',
    text: 'Cortes clásicos con lavados modernos. El denim que nunca pasa de moda.',
    cta: { label: 'Ver casacas', to: '/catalogo?categoria=casacas' },
  },
  {
    image: U('1508216310976-c518daae0cdc'),
    kicker: 'Hoodies',
    title: 'Poleras oversize',
    text: 'Abrigadoras, suaves y con estilo. Perfectas para el invierno limeño.',
    cta: { label: 'Ver poleras', to: '/catalogo?categoria=poleras' },
  },
  {
    image: U('1483985988355-763728e1935b'),
    kicker: 'Ofertas',
    title: 'Hasta -30%',
    text: 'Precios que no se repiten. Delivery a todo Lima por solo S/ 5.',
    cta: { label: 'Ver ofertas', to: '/catalogo?ofertas=1' },
  },
];

export const LOOKBOOK = [
  U('1635650804263-1a1941e14df5', 800),
  U('1588117260148-b47818741c74', 800),
  U('1611955874253-78c6c3959c41', 800),
  U('1635650804483-2a77a8c9e728', 800),
  U('1623596305214-19f21cbf48ee', 800),
  U('1721637635502-b0abaaa75edb', 800),
];

export const ABOUT_IMAGE = U('1441984904996-e0b6ba687e04', 1200);
export const STORE_IMAGE = U('1441986300917-64674bd600d8', 1600);

/** Fechas comerciales para la cuenta regresiva del inicio. */
export const nextSaleEvent = (now = new Date()) => {
  const y = now.getFullYear();
  const nthWeekday = (year, month, weekday, n) => {
    const first = new Date(year, month, 1);
    const offset = (weekday - first.getDay() + 7) % 7;
    return new Date(year, month, 1 + offset + 7 * (n - 1));
  };
  const events = (year) => [
    { name: 'San Valentín', date: new Date(year, 1, 14) },
    { name: 'Día de la Madre', date: nthWeekday(year, 4, 0, 2) },
    { name: 'Día del Padre', date: nthWeekday(year, 5, 0, 3) },
    { name: 'Fiestas Patrias', date: new Date(year, 6, 28) },
    { name: 'Black Friday', date: nthWeekday(year, 10, 5, 4) },
    { name: 'Navidad', date: new Date(year, 11, 25) },
  ];
  return [...events(y), ...events(y + 1)].find((e) => e.date.getTime() + 86_400_000 > now.getTime());
};
