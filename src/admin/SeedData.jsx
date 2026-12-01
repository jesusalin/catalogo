import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Database, ShieldCheck } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { runSeeder } from '../services/seeder';
import { SEED_CATEGORIES, SEED_PRODUCTS, SEED_SIZES } from '../services/seedData';
import { friendlyError } from '../lib/errors';
import { migrateLegacyOrders } from '../services/orders';

export default function SeedData() {
  const toast = useToast();
  const [state, setState] = useState({ running: false, done: null, progress: 0 });
  const [migrating, setMigrating] = useState(false);

  const migrate = async () => {
    if (!window.confirm('Se moverán los datos personales (nombre, correo, celular, dirección y notas) de los pedidos antiguos a la colección protegida. ¿Continuar?')) return;
    setMigrating(true);
    try {
      const n = await migrateLegacyOrders();
      toast.success(n ? `Listo: ${n} pedido(s) antiguo(s) protegidos.` : 'No hay pedidos antiguos por proteger. ✅');
    } catch (e) {
      toast.error(friendlyError(e));
    } finally {
      setMigrating(false);
    }
  };

  const run = async () => {
    if (!window.confirm(`Se crearán/actualizarán ${SEED_CATEGORIES.length} categorías, ${SEED_SIZES.length} tallas y ${SEED_PRODUCTS.length} productos de ejemplo. Tus productos propios no se tocan. ¿Continuar?`)) return;
    setState({ running: true, done: null, progress: 0 });
    try {
      const result = await runSeeder((done, total) => setState((s) => ({ ...s, progress: Math.round((done / total) * 100) })));
      setState({ running: false, done: result, progress: 100 });
      toast.success('¡Datos de ejemplo cargados!');
    } catch (e) {
      setState({ running: false, done: null, progress: 0 });
      toast.error(friendlyError(e));
    }
  };

  return (
    <>
      <div className="admin-head"><h1>Datos de ejemplo (Seeder)</h1></div>
      <div className="panel narrow-panel">
        <Database size={44} className="gold" />
        <h3>Llena tu Firestore en un clic</h3>
        <p>Firebase no usa archivos <code>.sql</code>: este botón crea directamente en tu base de datos:</p>
        <ul>
          <li><strong>{SEED_CATEGORIES.length} categorías</strong>: {SEED_CATEGORIES.map((c) => c.name).join(', ')}.</li>
          <li><strong>{SEED_SIZES.length} tallas</strong>: ropa (XS–XXL), jeans (28–36), calzado (38–43) y talla única.</li>
          <li><strong>{SEED_PRODUCTS.length} productos</strong> con fotos, precios, ofertas, colores y stock por talla.</li>
        </ul>
        <p className="muted small">Es seguro ejecutarlo varias veces: usa ids fijos, no duplica nada y no borra los productos que tú creaste. Los productos de ejemplo vuelven a su stock inicial.</p>
        {state.running && <div className="progress"><span style={{ width: `${state.progress}%` }} /></div>}
        <button type="button" className="btn btn-gold btn-lg btn-shine" onClick={run} disabled={state.running}>
          {state.running ? `Cargando... ${state.progress}%` : 'Cargar datos de ejemplo'}
        </button>
        {state.done && (
          <div className="alert alert-success mt-2">
            <CheckCircle2 size={18} /> Listo: {state.done.categories} categorías, {state.done.sizes} tallas y {state.done.products} productos.
            {' '}<Link to="/admin/productos">Ver productos</Link> · <Link to="/" target="_blank">Ver tienda</Link>
          </div>
        )}
      </div>
      <div className="panel narrow-panel">
        <ShieldCheck size={40} className="gold" />
        <h3>Proteger pedidos antiguos</h3>
        <p className="muted">Los pedidos creados antes de esta versión guardaban los datos del cliente en el pedido público. Ejecútalo una vez después de publicar las reglas nuevas.</p>
        <button type="button" className="btn btn-dark" onClick={migrate} disabled={migrating}>{migrating ? 'Protegiendo...' : 'Proteger pedidos antiguos'}</button>
      </div>
    </>
  );
}
