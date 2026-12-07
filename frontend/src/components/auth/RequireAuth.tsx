import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { UserRole } from '../../types';
import { useAuth } from '../../context/auth-context';
import { Spinner } from '../ui/Spinner';

export function RequireAuth({ role }: { role?: UserRole }) {
  const { user, ready } = useAuth();
  const location = useLocation();

  if (!ready) {
    return (
      <div className="grid min-h-screen place-items-center">
        <div className="flex flex-col items-center gap-3">
          <Spinner />
          <p className="text-sm text-mist-400">Restoring your session…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  if (role && user.role !== role) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/'} replace />;
  }

  return <Outlet />;
}
