import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { UserRole } from '../../types';
import { useAuth } from '../../context/auth-context';

export function RequireAuth({ role }: { role?: UserRole }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    const loginPath = role === 'admin' ? '/admin/login' : '/login';
    return (
      <Navigate
        to={loginPath}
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
