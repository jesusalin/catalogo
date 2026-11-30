import { Link } from 'react-router-dom';
import { Clock, Compass, Facebook, Instagram, MapPin, MessageCircle, Music2, Phone } from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import Reveal from '../components/ui/Reveal';
import SafeImage from '../components/ui/SafeImage';
import CountUp from '../components/ui/CountUp';
import { ABOUT_IMAGE, STORE_IMAGE } from '../config/content';
import { STORE } from '../config/store';
import { waConsulta } from '../lib/whatsapp';
import { moneyCents } from '../lib/format';

export function About() {
  return (
    <>
      <PageHeader title="Nosotros" subtitle={STORE.slogan} image={STORE_IMAGE} />
      <section className="section">
        <div className="container about">
          <Reveal effect="left"><SafeImage src={ABOUT_IMAGE} alt="Nuestra tienda" className="about-img" /></Reveal>
          <Reveal effect="right">
            <span className="kicker">Nuestra historia</span>
            <h2 className="section-title">Moda urbana con <span className="shine-text">identidad</span></h2>
            <p>{STORE.name} nació en Lima con una idea simple: que vestir bien no sea complicado ni caro. Seleccionamos prendas urbanas con buena calidad, cortes actuales y precios justos.</p>
            <p>Atendemos por WhatsApp, enviamos a todo Lima y aceptamos Yape y Plin para que comprar sea rápido y seguro.</p>
            <div className="about-stats">
              <div><strong><CountUp end={STORE.stats.years} suffix="+" /></strong><span>años</span></div>
              <div><strong><CountUp end={STORE.stats.customers} suffix="+" /></strong><span>clientes</span></div>
              <div><strong><CountUp end={STORE.stats.districts} /></strong><span>distritos</span></div>
            </div>
            <Link to="/catalogo" className="btn btn-gold btn-shine">Ver catálogo</Link>
          </Reveal>
        </div>
      </section>
    </>
  );
}

export function Contact() {
  const rows = [
    { icon: MessageCircle, title: 'WhatsApp', value: STORE.phoneDisplay, href: waConsulta() },
    { icon: MapPin, title: 'Dirección', value: `${STORE.address}, ${STORE.city}` },
    { icon: Clock, title: 'Horario', value: STORE.hours },
    { icon: Instagram, title: 'Instagram', value: '@eark_mn', href: STORE.socials.instagram },
    { icon: Music2, title: 'TikTok', value: '@a_law13', href: STORE.socials.tiktok },
    { icon: Facebook, title: 'Facebook', value: 'EARK Store', href: STORE.socials.facebook },
  ];
  return (
    <>
      <PageHeader title="Contacto" subtitle="¿Dudas con tu talla o tu pedido? Escríbenos." />
      <section className="section-sm">
        <div className="container contact">
          <div className="panel">
            {rows.map(({ icon: Icon, title, value, href }) => (
              <div key={title} className="contact-row">
                <span className="benefit-icon"><Icon size={20} /></span>
                <div>
                  <strong>{title}</strong>
                  {href ? <a href={href} target="_blank" rel="noopener noreferrer">{value}</a> : <p>{value}</p>}
                </div>
              </div>
            ))}
            <a href={waConsulta()} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp btn-block btn-lg"><Phone size={18} /> Chatear ahora</a>
          </div>
          <div className="map-wrap">
            <iframe src={STORE.mapsEmbed} title={`Ubicación de ${STORE.name}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
          </div>
        </div>
      </section>
    </>
  );
}

const SIZE_TABLE = [
  ['XS', '84 - 88', '68 - 72', '64 - 66'],
  ['S', '88 - 94', '72 - 78', '66 - 68'],
  ['M', '94 - 100', '78 - 84', '68 - 70'],
  ['L', '100 - 106', '84 - 90', '70 - 72'],
  ['XL', '106 - 112', '90 - 96', '72 - 74'],
  ['XXL', '112 - 118', '96 - 102', '74 - 76'],
];

export function SizeGuide() {
  return (
    <>
      <PageHeader title="Guía de tallas" subtitle="Medidas referenciales en centímetros." />
      <section className="section-sm">
        <div className="container narrow">
          <div className="panel">
            <h3>Polos, poleras, casacas y vestidos</h3>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Talla</th><th>Pecho</th><th>Cintura</th><th>Largo</th></tr></thead>
                <tbody>{SIZE_TABLE.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i}>{i === 0 ? <strong>{c}</strong> : c}</td>)}</tr>)}</tbody>
              </table>
            </div>
            <h3 className="mt-4">Jeans</h3>
            <p className="muted">La talla del jean equivale a tu cintura en pulgadas: 28 ≈ 71 cm, 30 ≈ 76 cm, 32 ≈ 81 cm, 34 ≈ 86 cm, 36 ≈ 91 cm.</p>
            <h3 className="mt-4">Zapatillas</h3>
            <p className="muted">Usamos tallas peruanas (38 a 43). Mide tu pie de talón a punta: 24.5 cm ≈ 38, 26 cm ≈ 40, 27.5 cm ≈ 42.</p>
            <a href={waConsulta()} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp mt-2"><MessageCircle size={18} /> ¿Dudas? Te asesoramos</a>
          </div>
        </div>
      </section>
    </>
  );
}

export function Terms() {
  return (
    <>
      <PageHeader title="Términos de compra" />
      <section className="section-sm">
        <div className="container narrow panel legal">
          <p className="muted small">Texto referencial: revísalo y adáptalo a tu negocio.</p>
          <h3>1. Pedidos</h3>
          <p>El pedido se confirma cuando validamos tu pago o, en pagos contra entrega, cuando lo confirmamos por WhatsApp. Hasta entonces el stock no queda reservado.</p>
          <h3>2. Precios y pagos</h3>
          <p>Precios en soles (S/). Aceptamos Yape, Plin, transferencia y pago contra entrega.</p>
          <h3>3. Envíos</h3>
          <p>Delivery a todo Lima y Callao por {moneyCents(STORE.delivery.costCents)}, en {STORE.delivery.eta} desde la confirmación del pago.</p>
          <h3>4. Cambios</h3>
          <p>Coordina cualquier cambio de talla o modelo por WhatsApp. La prenda debe estar sin uso y con etiquetas.</p>
          <h3>5. Datos personales</h3>
          <p>Usamos tus datos solo para procesar y entregar tu pedido, conforme a la Ley N.° 29733 de Protección de Datos Personales.</p>
        </div>
      </section>
    </>
  );
}

export function NotFound() {
  return (
    <section className="section">
      <div className="container empty">
        <div className="big-404 shine-text">404</div>
        <Compass size={48} className="empty-icon" />
        <h1>Esta página se fue de outfit</h1>
        <p className="muted">La página que buscas no existe o fue movida.</p>
        <div className="gap-row center">
          <Link to="/" className="btn btn-outline">Inicio</Link>
          <Link to="/catalogo" className="btn btn-dark">Ver catálogo</Link>
        </div>
      </div>
    </section>
  );
}
