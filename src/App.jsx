import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import Layout from './components/layout/Layout';
import { RequireAdmin, RequireAuth, RequirePerm } from './components/RouteGuards';
import { Spinner } from './components/ui/Feedback';
import Home from './pages/Home';
import Catalog from './pages/Catalog';
import ProductDetail from './pages/ProductDetail';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import OrderView from './pages/OrderView';
import Track from './pages/Track';
import Favorites from './pages/Favorites';
import Account from './pages/Account';
import { Login, Register } from './pages/AuthPages';
import { About, Contact, NotFound, SizeGuide, Terms } from './pages/InfoPages';

// El panel se carga bajo demanda: los clientes nunca descargan su código.
const AdminLayout = lazy(() => import('./admin/AdminLayout'));
const Dashboard = lazy(() => import('./admin/Dashboard'));
const Products = lazy(() => import('./admin/Products'));
const ProductForm = lazy(() => import('./admin/ProductForm'));
const Categories = lazy(() => import('./admin/Categories'));
const Sizes = lazy(() => import('./admin/Sizes'));
const Orders = lazy(() => import('./admin/Orders'));
const OrderDetail = lazy(() => import('./admin/OrderDetail'));
const Admins = lazy(() => import('./admin/Admins'));
const SeedData = lazy(() => import('./admin/SeedData'));
const Claims = lazy(() => import('./admin/Claims'));
const ClaimDetail = lazy(() => import('./admin/ClaimDetail'));
const Reports = lazy(() => import('./admin/Reports'));
const Inventory = lazy(() => import('./admin/Inventory'));
const ReviewsAdmin = lazy(() => import('./admin/Reviews'));
const Setup = lazy(() => import('./admin/Setup'));

export default function App() {
  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="catalogo" element={<Catalog />} />
          <Route path="producto/:id" element={<ProductDetail />} />
          <Route path="carrito" element={<Cart />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="pedido/:code" element={<OrderView />} />
          <Route path="seguimiento" element={<Track />} />
          <Route path="favoritos" element={<Favorites />} />
          <Route path="mi-cuenta" element={<RequireAuth><Account /></RequireAuth>} />
          <Route path="login" element={<Login />} />
          <Route path="registro" element={<Register />} />
          <Route path="nosotros" element={<About />} />
          <Route path="contacto" element={<Contact />} />
          <Route path="guia-de-tallas" element={<SizeGuide />} />
          <Route path="terminos" element={<Terms />} />
          <Route path="admin/setup" element={<Setup />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        <Route path="admin" element={<RequireAdmin><AdminLayout /></RequireAdmin>}>
          <Route index element={<Dashboard />} />
          <Route path="productos" element={<RequirePerm perm="catalog.manage"><Products /></RequirePerm>} />
          <Route path="productos/nuevo" element={<RequirePerm perm="catalog.manage"><ProductForm /></RequirePerm>} />
          <Route path="productos/:id" element={<RequirePerm perm="catalog.manage"><ProductForm /></RequirePerm>} />
          <Route path="categorias" element={<RequirePerm perm="catalog.manage"><Categories /></RequirePerm>} />
          <Route path="tallas" element={<RequirePerm perm="catalog.manage"><Sizes /></RequirePerm>} />
          <Route path="pedidos" element={<RequirePerm perm="orders.view"><Orders /></RequirePerm>} />
          <Route path="pedidos/:code" element={<RequirePerm perm="orders.view"><OrderDetail /></RequirePerm>} />
          <Route path="reclamos" element={<RequirePerm perm="claims.manage"><Claims /></RequirePerm>} />
          <Route path="reclamos/:code" element={<RequirePerm perm="claims.manage"><ClaimDetail /></RequirePerm>} />
          <Route path="inventario" element={<RequirePerm perm="inventory.view"><Inventory /></RequirePerm>} />
          <Route path="resenas" element={<RequirePerm perm="reviews.manage"><ReviewsAdmin /></RequirePerm>} />
          <Route path="reportes" element={<RequirePerm perm="reports.view"><Reports /></RequirePerm>} />
          <Route path="administradores" element={<RequirePerm perm="staff.manage"><Admins /></RequirePerm>} />
          <Route path="datos" element={<RequirePerm perm="seed.run"><SeedData /></RequirePerm>} />
        </Route>
      </Routes>
    </Suspense>
  );
}
