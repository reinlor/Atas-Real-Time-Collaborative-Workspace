import { useState, type FormEvent } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { TextInput } from '@/components/ui/TextInput';
import { AuthLayout } from '@/features/auth/components/AuthLayout';
import { setNewPassword } from '@/features/auth/api/authApi';
import { getApiErrorMessage } from '@/lib/apiClient';

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token')?.trim() ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const mismatch = password.length > 0 && confirm.length > 0 && password !== confirm;
  const canSubmit = token.length > 0 && password.length >= 8 && password === confirm && !loading && !success;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;
    setLoading(true); setError('');
    try { await setNewPassword({ token, newPassword: password, confirmPassword: confirm }); setSuccess(true); }
    catch (cause: unknown) { setError(getApiErrorMessage(cause, 'Unable to reset password.')); }
    finally { setLoading(false); }
  }

  return (
    <main className="flex min-h-svh w-full items-center justify-center bg-main p-4 md:p-8">
      <AuthLayout eyebrow="Reset password" title="Set a new password" subtitle="Choose a secure password with at least 8 characters." centered>
        <div className="mb-5 flex items-center gap-3 text-brand">
          <KeyRound aria-hidden="true" />
          <span className="text-sm text-secondary">Password recovery</span>
        </div>

        {!token ?
          <p
            role="alert"
            className="rounded-xl border border-danger/30 bg-danger/5 p-4 text-sm text-danger">
            Reset link is missing its token.
          </p> :
          success ?
            <div
              role="status"
              className="space-y-4">
              <CheckCircle2 className="text-brand" aria-hidden="true" />
              <p className="rounded-xl border border-success/30 bg-success/10 p-3 text-sm text-success">Password reset successfully.</p>
              <Link to="/login">
                <Button className="w-full">
                  Back to login
                </Button>
              </Link>
            </div> : <form onSubmit={submit} className="space-y-4">
              <label className="block text-xs font-medium text-secondary" htmlFor="new-password">
                New password
              </label>

              <TextInput
                id="new-password"
                isPassword={!show}
                autoComplete="new-password"
                value={password}
                onChange={
                  e => setPassword(e.target.value)
                }
                placeholder="At least 8 characters" />
              <div className="flex items-center justify-between">
                <label
                  className="text-xs font-medium text-secondary"
                  htmlFor="confirm-password">
                  Confirm password
                </label>
                <button
                  type="button" onClick={() => setShow(v => !v)}
                  aria-label={show ? 'Hide passwords' : 'Show passwords'}
                  className="cursor-pointer rounded p-1 text-accent-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">{
                    show ? <EyeOff size={16} /> : <Eye size={16} />
                  }
                </button>
              </div>

              <TextInput
                id="confirm-password"
                isPassword={!show}
                autoComplete="new-password"
                value={confirm}
                onChange={
                  e => setConfirm(e.target.value)
                }
                hasError={mismatch} />

              {
                mismatch && <p className="text-xs text-danger">
                  Passwords don't match.</p>
              }{
                error && <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 p-3 text-sm text-danger">{error}</p>
              }
              <Button
                type="submit"
                className="w-full"
                isLoading={loading}
                disabled={!canSubmit}>
                Confirm
              </Button>
            </form>}
      </AuthLayout></main>);
}
