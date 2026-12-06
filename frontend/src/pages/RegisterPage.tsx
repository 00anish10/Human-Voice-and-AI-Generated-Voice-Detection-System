import { AuthShell } from '../components/auth/AuthShell';
import { AuthPage } from '../components/auth/AuthPage';

export default function RegisterPage() {
  return (
    <AuthShell role="user">
      <AuthPage mode="register" role="user" />
    </AuthShell>
  );
}
