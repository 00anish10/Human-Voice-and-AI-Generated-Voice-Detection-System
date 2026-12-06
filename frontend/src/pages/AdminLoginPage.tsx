import { AuthShell } from '../components/auth/AuthShell';
import { AuthPage } from '../components/auth/AuthPage';

export default function AdminLoginPage() {
  return (
    <AuthShell role="admin">
      <AuthPage mode="login" role="admin" />
    </AuthShell>
  );
}
