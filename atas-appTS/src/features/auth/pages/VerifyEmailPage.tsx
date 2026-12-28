import { useEffect, useState } from 'react';
import { CheckCircle2, CircleAlert, ShieldCheck } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { AuthLayout } from '@/features/auth/components/AuthLayout';
import { verifyUser } from '@/features/auth/api/authApi';
import { getApiErrorMessage } from '@/lib/apiClient';

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token')?.trim() ?? '';
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>(token ? 'loading' : 'error');
  const [message, setMessage] = useState(token ? '' : 'Verification link is missing its token.');

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    void verifyUser({ token }).then(() => {
      if (!cancelled) setStatus('success');
    }).catch((error: unknown) => {
      if (!cancelled) { setMessage(getApiErrorMessage(error, 'Email verification was unsuccessful.')); setStatus('error'); }
    });
    return () => { cancelled = true; };
  }, [token]);

  return (
    <main className="flex min-h-svh w-full items-center justify-center bg-main p-4 md:p-8">
      <AuthLayout
        eyebrow="Email verification"
        title="Verify your email"
        subtitle="Your account verification status is shown below."
        centered>
        <div className="mb-5 flex items-center gap-3 text-brand">
          <ShieldCheck aria-hidden="true" />
          <span className="text-sm text-secondary">atas account security</span>
        </div>

        {
          status === 'loading' ?
            <p role="status" className="rounded-xl border border-divider bg-input p-4 text-sm text-secondary">
              Verifying your Email
            </p> : <div role={status === 'error' ? 'alert' : 'status'} className="space-y-4">
              {
            status === 'success' ? <>
                  <CheckCircle2 className="text-brand" aria-hidden="true" />
                  <p className="rounded-xl border border-success/30 bg-success/10 p-3 text-sm text-success">Email verified successfully.</p></> :
                  <><CircleAlert className="text-danger" aria-hidden="true" />

                    <p className="rounded-xl border border-danger/30 bg-danger/5 p-3 text-sm text-danger">{
                      message || 'Email verification was unsuccessful. Request a new verification link by signing in.'
                    }
                    </p>
                  </>
              }
              <Link to="/login">
                <Button className="w-full">Back to login
                </Button>
              </Link>
            </div>}
      </AuthLayout></main>);
}
