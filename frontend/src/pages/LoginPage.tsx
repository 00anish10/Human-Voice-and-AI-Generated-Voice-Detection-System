import { AuthShell } from '../components/auth/AuthShell';
import { AuthPage } from '../components/auth/AuthPage';

export default function LoginPage() {
  return (
    <AuthShell role="user">
      <AuthPage mode="login" role="user" />
    </AuthShell>
  );
}
