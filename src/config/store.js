/**
 * Datos públicos del negocio. Edita este archivo para cambiar contacto, pagos o delivery.
 */
export const STORE = {
  name: 'EARK Store',
  shortName: 'EARK',
  tagline: 'Moda Urbana',
  slogan: 'Viste tu actitud',
  whatsapp: '51934420700', // solo dígitos, con código de país
  phoneDisplay: '+51 934 420 700',
  address: 'Bolívar La C, Grupo 7',
  city: 'Lima, Perú',
  hours: 'Lun a Sáb 9:00 a.m. - 8:00 p.m. · Dom 10:00 a.m. - 2:00 p.m.',
  payments: {
    yape: { number: '934 420 700', holder: 'Johan Mamani', qr: '/img/yape-qr.jpg' },
    plin: { number: '934 420 700', holder: 'Johan Mamani' },
    transfer: { account: '934 420 700', holder: 'Johan Mamani' },
  },
  socials: {
    instagram: 'https://www.instagram.com/eark_mn',
    facebook: 'https://www.facebook.com/share/19tE9GoVQ2/',
    tiktok: 'https://www.tiktok.com/@a_law13',
  },
  mapsEmbed:
    'https://www.google.com/maps?q=Bol%C3%ADvar%20La%20C%20Grupo%207%2C%20Lima%2C%20Per%C3%BA&output=embed',
  delivery: {
    costCents: 500, // S/ 5.00 a todo Lima
    eta: '24 a 48 horas',
    districts: [
      'Ancón', 'Ate', 'Barranco', 'Breña', 'Carabayllo', 'Chaclacayo', 'Chorrillos', 'Cieneguilla',
      'Comas', 'El Agustino', 'Independencia', 'Jesús María', 'La Molina', 'La Victoria', 'Lima Cercado',
      'Lince', 'Los Olivos', 'Lurigancho-Chosica', 'Lurín', 'Magdalena del Mar', 'Miraflores',
      'Pachacámac', 'Pucusana', 'Pueblo Libre', 'Puente Piedra', 'Punta Hermosa', 'Punta Negra', 'Rímac',
      'San Bartolo', 'San Borja', 'San Isidro', 'San Juan de Lurigancho', 'San Juan de Miraflores',
      'San Luis', 'San Martín de Porres', 'San Miguel', 'Santa Anita', 'Santa María del Mar',
      'Santa Rosa', 'Santiago de Surco', 'Surquillo', 'Villa El Salvador', 'Villa María del Triunfo',
      'Callao',
    ],
  },
  stats: { years: 5, customers: 2800, products: 150, districts: 44 },
};

export const PAYMENT_METHODS = [
  { id: 'yape', label: 'Yape', hint: 'Escanea el QR o yapea al número', className: 'pay-yape' },
  { id: 'plin', label: 'Plin', hint: 'Transferencia inmediata', className: 'pay-plin' },
  { id: 'transferencia', label: 'Transferencia', hint: 'Depósito a cuenta', className: 'pay-bank' },
  { id: 'contraentrega', label: 'Contra entrega', hint: 'Paga en efectivo al recibir', className: 'pay-cash' },
];

export const GENDERS = [
  { id: 'hombre', label: 'Hombre' },
  { id: 'mujer', label: 'Mujer' },
  { id: 'unisex', label: 'Unisex' },
];

export const LOW_STOCK = 3;
export const MAX_QTY_PER_ITEM = 10;
