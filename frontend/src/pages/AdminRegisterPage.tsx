import { AuthShell } from '../components/auth/AuthShell';
import { AuthPage } from '../components/auth/AuthPage';

export default function AdminRegisterPage() {
  return (
    <AuthShell role="admin">
      <AuthPage mode="register" role="admin" />
    </AuthShell>
  );
}
