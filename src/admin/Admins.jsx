import { useState } from 'react';
import { ShieldCheck, Trash2 } from 'lucide-react';
import { ErrorState, Spinner } from '../components/ui/Feedback';
import Pager from '../components/ui/Pager';
import { usePaged } from '../hooks/usePaged';
import { useAsync } from '../hooks/useAsync';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { addAdminByEmail, listAdmins, listUsers, removeAdmin, setAdminRole } from '../services/auth';
import { formatDate } from '../lib/format';
import { friendlyError } from '../lib/errors';
import { ROLES, ROLE_IDS, roleLabel, roleTone } from '../lib/roles';

export default function Admins() {
  const { user } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(async () => {
    const [admins, users] = await Promise.all([listAdmins(), listUsers()]);
    return { admins, users };
  }, []);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('vendedor');
  const [busy, setBusy] = useState(false);
  const usersPaged = usePaged(data?.users ?? [], 20);

  const add = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await addAdminByEmail(email, role);
      toast.success(`${email} ahora es ${roleLabel(role)}.`);
      setEmail('');
      await reload();
    } catch (err) { toast.error(friendlyError(err)); } finally { setBusy(false); }
  };

  const changeRole = async (a, newRole) => {
    if (newRole === a.role) return;
    if (newRole === 'dueno' && !window.confirm(`¿Dar acceso total (Dueño) a ${a.email}? Podrá gestionar el equipo.`)) return;
    try {
      await setAdminRole(a.id, newRole);
      toast.success(`${a.email} ahora es ${roleLabel(newRole)}.`);
      await reload();
    } catch (err) { toast.error(friendlyError(err)); }
  };

  const remove = async (a) => {
    if (!window.confirm(`¿Quitar a ${a.email} del equipo? Perderá el acceso al panel.`)) return;
    try {
      await removeAdmin(a.id);
      toast.success('Acceso retirado.');
      await reload();
    } catch (err) { toast.error(friendlyError(err)); }
  };

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const roleById = new Map(data.admins.map((a) => [a.id, a.role]));

  return (
    <>
      <div className="admin-head"><h1>Equipo y roles</h1></div>
      <form className="panel toolbar" onSubmit={add}>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="correo@ejemplo.com (la persona debe estar registrada)" required />
        <select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Rol">
          {ROLE_IDS.map((r) => <option key={r} value={r}>{roleLabel(r)}</option>)}
        </select>
        <button type="submit" className="btn btn-gold" disabled={busy}><ShieldCheck size={16} /> Agregar al equipo</button>
      </form>

      <div className="panel">
        <h3>¿Qué puede hacer cada rol?</h3>
        {ROLE_IDS.map((r) => (
          <div key={r} className="row-between list-row">
            <span className={`status status-${roleTone(r)}`}>{ROLES[r].label}</span>
            <span className="muted small">{ROLES[r].description}</span>
          </div>
        ))}
      </div>

      <div className="admin-grid">
        <div className="panel">
          <h3>Equipo ({data.admins.length})</h3>
          {data.admins.map((a) => (
            <div key={a.id} className="row-between list-row">
              <span>{a.email} {a.id === user.uid && <span className="status status-gold">Tú</span>}</span>
              {a.id === user.uid ? (
                <span className={`status status-${roleTone(a.role)}`}>{roleLabel(a.role)}</span>
              ) : (
                <span className="gap-row">
                  <select value={a.role} onChange={(e) => changeRole(a, e.target.value)} aria-label={`Rol de ${a.email}`}>
                    {ROLE_IDS.map((r) => <option key={r} value={r}>{roleLabel(r)}</option>)}
                  </select>
                  <button type="button" className="icon-btn danger" onClick={() => remove(a)} aria-label="Quitar"><Trash2 size={16} /></button>
                </span>
              )}
            </div>
          ))}
        </div>
        <div className="panel">
          <h3>Clientes registrados ({data.users.length})</h3>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Nombre</th><th>Correo</th><th>Celular</th><th>Registro</th></tr></thead>
              <tbody>
                {usersPaged.pageItems.map((u) => (
                  <tr key={u.id}>
                    <td>{u.name} {roleById.has(u.id) && <span className={`status status-${roleTone(roleById.get(u.id))}`}>{roleLabel(roleById.get(u.id))}</span>}</td>
                    <td>{u.email}</td>
                    <td>{u.phone || '—'}</td>
                    <td>{formatDate(u.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager {...usersPaged} />
        </div>
      </div>
    </>
  );
}
