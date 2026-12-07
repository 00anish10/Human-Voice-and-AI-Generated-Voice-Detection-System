export interface PasswordCheck {
  label: string;
  met: boolean;
}

export interface PasswordAnalysis {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Very weak' | 'Weak' | 'Fair' | 'Strong' | 'Excellent';
  checks: PasswordCheck[];
}

export function analysePassword(password: string): PasswordAnalysis {
  const checks: PasswordCheck[] = [
    { label: 'At least 8 characters', met: password.length >= 8 },
    { label: 'Contains a letter', met: /[A-Za-z]/.test(password) },
    { label: 'Contains a number', met: /[0-9]/.test(password) },
    {
      label: '12+ characters or a symbol',
      met: password.length >= 12 || /[^A-Za-z0-9]/.test(password),
    },
  ];

  const passed = checks.filter((check) => check.met).length;
  const score = Math.min(4, passed) as PasswordAnalysis['score'];
  const label: PasswordAnalysis['label'] = [
    'Very weak',
    'Weak',
    'Fair',
    'Strong',
    'Excellent',
  ][score] as PasswordAnalysis['label'];

  return { score, label, checks };
}

export function validatePassword(password: string): string | null {
  if (password.length < 8) return 'Use at least 8 characters for your password.';
  if (password.length > 72) return 'Passwords can be at most 72 characters.';
  if (!/[A-Za-z]/.test(password)) {
    return 'Include at least one letter in your password.';
  }
  if (!/[0-9]/.test(password)) {
    return 'Include at least one number in your password.';
  }
  return null;
}
