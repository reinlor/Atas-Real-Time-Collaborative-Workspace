import {
  useState,
  type ChangeEventHandler,
  type SubmitEventHandler,
} from 'react';
import { useNavigate } from 'react-router';
import { Modal } from '@/components/ui/Modal';
import {
  loginUser,
  registerUser,
  requestPasswordReset,
} from '@/features/auth/api/authApi';
import { AuthLayout } from '@/features/auth/components/AuthLayout';
import { ForgotForm } from '@/features/auth/components/ForgotForm';
import { LoginForm } from '@/features/auth/components/LoginForm';
import { RegisterForm } from '@/features/auth/components/RegisterForm';
import type {
  AuthFeedback,
  AuthFeedbackType,
  AuthFieldErrors,
  AuthFieldName,
  AuthFormMode,
  AuthFormValues,
  AuthModalState,
  GoogleLoginResponse,
} from '@/features/auth/types/auth.types';
import {
  hasValidationErrors,
  normalizeEmail,
  validateForgotPasswordForm,
  validateLoginForm,
  validateRegisterForm,
} from '@/features/auth/utils/validation';
import { getApiErrorMessage } from '@/lib/apiClient';

interface ScreenCopy {
  readonly eyebrow: string;
  readonly title: string;
  readonly subtitle: string;
}

const SCREEN_COPY: Record<AuthFormMode, ScreenCopy> = {
  login: {
    eyebrow: 'Sign in',
    title: 'Welcome back',
    subtitle: 'Enter your credentials to continue.',
  },
  register: {
    eyebrow: 'Create account',
    title: 'Join atas',
    subtitle: 'Start planning with your team in minutes.',
  },
  forgot: {
    eyebrow: 'Reset password',
    title: 'Forgot your password?',
    subtitle: "We'll email you a link to get back in.",
  },
};

const FEEDBACK_STYLES: Record<AuthFeedbackType, string> = {
  success: 'border-success/40 bg-success/10 text-success',
  error: 'border-danger/40 bg-danger/10 text-danger',
  info: 'border-brand/40 bg-brand/10 text-brand',
};

const ACTIVE_PANEL_CLASSES = 'opacity-100 scale-100 pointer-events-auto z-10';
const HIDDEN_PANEL_CLASSES = 'opacity-0 scale-95 pointer-events-none z-0';

function isAuthFieldName(name: string): name is AuthFieldName {
  return name === 'email' || name === 'password' || name === 'username';
}

export function LoginPage() {
  const navigate = useNavigate();

  // TODO: connect to AuthContext to redirect already-authenticated users away from login
  const [activeForm, setActiveForm] = useState<AuthFormMode>('login');
  const [formData, setFormData] = useState<AuthFormValues>({
    email: '',
    password: '',
    username: '',
  });
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors>({});
  const [isButtonLoading, setIsButtonLoading] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<AuthFeedback | null>(null);

  const [modalState, setModalState] = useState<AuthModalState>({
    display: false,
    title: '',
    content: '',
  });

  const handleConfirmModal = () => {
    setIsButtonLoading(false);
    setModalState({ display: false, title: '', content: '' });
  };

  const displayModal = (title: string, content: string) => {
    setModalState({
      display: true,
      title,
      content,
    });
  };

  const handleInputChange: ChangeEventHandler<HTMLInputElement> = (event) => {
    const { name, value } = event.target;
    if (!isAuthFieldName(name)) return;

    setFormData((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => {
      if (!prev[name]) return prev;
      return { ...prev, [name]: undefined };
    });
  };

  const handleLogin: SubmitEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();

    const errors = validateLoginForm({
      email: formData.email,
      password: formData.password,
    });
    if (hasValidationErrors(errors)) {
      setFieldErrors(errors);
      setFeedback(null);
      return;
    }

    try {
      setIsButtonLoading(true);
      setFieldErrors({});
      setFeedback({ type: 'info', message: 'Signing you in...' });

      const response = await loginUser({
        email: normalizeEmail(formData.email),
        password: formData.password,
      });

      if (response.success) {
        // TODO: connect to AuthContext (store/refresh authenticated user state before navigating)
        setFeedback({
          type: 'success',
          message: response.message || 'Signed in successfully.',
        });
        navigate('/dashboard');
      } else {
        setFeedback({
          type: 'error',
          message: response.message || 'An error occurred during login.',
        });
      }
    } catch (error: unknown) {
      setFeedback({
        type: 'error',
        message: getApiErrorMessage(error, 'An error occurred during login.'),
      });
    } finally {
      setIsButtonLoading(false);
    }
  };

  const handleRegister: SubmitEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();

    const errors = validateRegisterForm(formData);
    if (hasValidationErrors(errors)) {
      setFieldErrors(errors);
      setFeedback(null);
      return;
    }

    try {
      setIsButtonLoading(true);
      setFieldErrors({});
      setFeedback({ type: 'info', message: 'Registering your account...' });

      const response = await registerUser({
        username: formData.username.trim(),
        email: normalizeEmail(formData.email),
        password: formData.password,
      });

      if (response.success) {
        setFormData((prev) => ({ ...prev, password: '', username: '' }));
        setFeedback({
          type: 'success',
          message: `Account created for ${response.data.user.username}. Please check your email to verify your account.`,
        });
        setActiveForm('login');
      } else {
        setFeedback({
          type: 'error',
          message: 'Registration failed. Please try again.',
        });
      }
    } catch (error: unknown) {
      setFeedback({
        type: 'error',
        message: getApiErrorMessage(
          error,
          'Registration failed. Please try again.',
        ),
      });
    } finally {
      setIsButtonLoading(false);
    }
  };

  const handleForgotPassword: SubmitEventHandler<HTMLFormElement> = async (
    event,
  ) => {
    event.preventDefault();

    const errors = validateForgotPasswordForm({ email: formData.email });
    if (hasValidationErrors(errors)) {
      setFieldErrors(errors);
      setFeedback(null);
      return;
    }

    try {
      setIsButtonLoading(true);
      setFieldErrors({});
      setFeedback({ type: 'info', message: 'Sending reset link...' });

      const response = await requestPasswordReset({
        email: normalizeEmail(formData.email),
      });

      if (response.success) {
        setFeedback(null);
        displayModal(
          'Reset Password',
          response.message || 'Confirmation link will be sent to your email.',
        );
      } else {
        setFeedback({
          type: 'error',
          message: response.message || 'Unable to send reset link.',
        });
      }
    } catch (error: unknown) {
      setFeedback({
        type: 'error',
        message: getApiErrorMessage(error, 'Unable to send reset link.'),
      });
    } finally {
      setIsButtonLoading(false);
    }
  };

  const handleGooglePending = (message: string) => {
    setFeedback({ type: 'info', message });
  };

  const handleGoogleSuccess = (response: GoogleLoginResponse) => {
    setFeedback({
      type: 'success',
      message: response.message || 'Signed in with Google.',
    });
  };

  const handleGoogleError = (message: string) => {
    setFeedback({ type: 'error', message });
  };

  const switchForm = (nextForm: AuthFormMode) => {
    setFormData((prev) => ({ ...prev, password: '' }));
    setFieldErrors({});
    setFeedback(null);
    setActiveForm(nextForm);
  };

  const copy = SCREEN_COPY[activeForm];

  return (
    <main className="flex justify-center items-center w-full min-h-svh bg-main p-4 md:p-8">
      <AuthLayout
        eyebrow={copy.eyebrow}
        title={copy.title}
        subtitle={copy.subtitle}
      >
        <Modal
          title={modalState.title}
          content={modalState.content}
          display={modalState.display}
          onConfirm={handleConfirmModal}
        />

        {feedback && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            className={`mb-5 flex items-start justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-xs ${FEEDBACK_STYLES[feedback.type]}`}
          >
            <span>{feedback.message}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Dismiss notification"
              className="opacity-70 hover:opacity-100 transition-opacity cursor-pointer leading-none text-sm"
            >
              &times;
            </button>
          </div>
        )}

        <div className="relative w-full min-h-[380px] grid grid-cols-1 items-start min-w-0">
          {/* Login Form */}
          <div
            aria-hidden={activeForm !== 'login'}
            className={`col-start-1 row-start-1 w-full transition-all duration-500 ease-in-out ${
              activeForm === 'login' ? ACTIVE_PANEL_CLASSES : HIDDEN_PANEL_CLASSES
            }`}
          >
            <LoginForm
              formData={{ email: formData.email, password: formData.password }}
              errors={{ email: fieldErrors.email, password: fieldErrors.password }}
              isActive={activeForm === 'login'}
              isLoading={isButtonLoading}
              onChange={handleInputChange}
              onSubmit={handleLogin}
              onSwitchForm={switchForm}
              onGooglePending={handleGooglePending}
              onGoogleSuccess={handleGoogleSuccess}
              onGoogleError={handleGoogleError}
            />
          </div>

          {/* Register Form */}
          <div
            aria-hidden={activeForm !== 'register'}
            className={`col-start-1 row-start-1 w-full transition-all duration-500 ease-in-out ${
              activeForm === 'register'
                ? ACTIVE_PANEL_CLASSES
                : HIDDEN_PANEL_CLASSES
            }`}
          >
            <RegisterForm
              formData={formData}
              errors={{
                email: fieldErrors.email,
                username: fieldErrors.username,
                password: fieldErrors.password,
              }}
              isActive={activeForm === 'register'}
              isLoading={isButtonLoading}
              onChange={handleInputChange}
              onSubmit={handleRegister}
              onSwitchForm={switchForm}
            />
          </div>

          {/* Forgot Password Form */}
          <div
            aria-hidden={activeForm !== 'forgot'}
            className={`col-start-1 row-start-1 w-full transition-all duration-500 ease-in-out ${
              activeForm === 'forgot'
                ? ACTIVE_PANEL_CLASSES
                : HIDDEN_PANEL_CLASSES
            }`}
          >
            <ForgotForm
              formData={{ email: formData.email }}
              errors={{ email: fieldErrors.email }}
              isActive={activeForm === 'forgot'}
              isLoading={isButtonLoading}
              onChange={handleInputChange}
              onSubmit={handleForgotPassword}
              onSwitchForm={switchForm}
            />
          </div>
        </div>
      </AuthLayout>
    </main>
  );
}
