import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export type ButtonVariant = 'primary' | 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'link';
export type ButtonSize = 'default' | 'xs' | 'sm' | 'lg' | 'icon' | 'icon-xs' | 'icon-sm' | 'icon-lg';

export const buttonVariants = cva(
  'group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent text-sm font-semibold whitespace-nowrap transition-all outline-none select-none focus-visible:ring-2 focus-visible:ring-brand/40 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*="size-"])]:size-4',
  {
    variants: {
      variant: {
        primary: 'bg-brand text-main hover:brightness-110 active:brightness-95',
        default: 'bg-brand text-main hover:brightness-110 active:brightness-95',
        secondary: 'border-divider bg-transparent text-primary hover:bg-input',
        outline: 'border-2 border-zinc-700/80 bg-zinc-900/80 text-zinc-100 shadow-sm hover:bg-zinc-800',
        ghost: 'text-primary hover:bg-input',
        destructive: 'bg-danger/10 text-danger hover:bg-danger/20',
        link: 'text-brand underline-offset-4 hover:underline',
      },
      size: {
        default: 'min-h-10 gap-2 px-4 py-2.5',
        xs: 'h-6 gap-1 rounded-md px-2 text-xs',
        sm: 'h-8 gap-1.5 px-3 text-sm',
        lg: 'h-11 gap-2 px-5',
        icon: 'size-10',
        'icon-xs': 'size-6 rounded-md',
        'icon-sm': 'size-8 rounded-md',
        'icon-lg': 'size-11',
      },
    },
    defaultVariants: { variant: 'primary', size: 'default' },
  },
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  children: ReactNode;
  variant?: ButtonVariant;
  isLoading?: boolean;
  loadingText?: string;
  cstyle?: string;
}

interface VariantStyle {
  readonly idle: string;
  readonly loading: string;
}

const VARIANTS: Record<ButtonVariant, VariantStyle> = {
  primary: {
    idle: 'bg-brand text-main hover:brightness-110 active:brightness-95',
    loading: 'bg-brand/50 text-main',
  },
  secondary: {
    idle: 'bg-transparent border border-divider text-primary hover:bg-input',
    loading: 'bg-input text-secondary',
  },
  outline: {
    idle: 'bg-zinc-900/80 border-2 border-zinc-700/80 text-zinc-100 hover:bg-zinc-800 shadow-sm',
    loading: 'bg-zinc-900/50 border-2 border-zinc-700/50 text-zinc-300',
  },
  default: {
    idle: 'bg-brand text-main hover:brightness-110 active:brightness-95',
    loading: 'bg-brand/50 text-main',
  },
  ghost: {
    idle: 'bg-transparent text-primary hover:bg-input',
    loading: 'bg-input text-secondary',
  },
  destructive: {
    idle: 'bg-danger/10 text-danger hover:bg-danger/20',
    loading: 'bg-danger/10 text-danger/60',
  },
  link: {
    idle: 'bg-transparent text-brand underline-offset-4 hover:underline',
    loading: 'bg-transparent text-brand/60',
  },
};

export function Button({
  children,
  onClick,
  isLoading = false,
  loadingText = 'Processing...',
  disabled = false,
  cstyle = '',
  className = '',
  type = 'button',
  variant = 'primary',
  size = 'default',
  ...props
}: ButtonProps) {
  const styles = VARIANTS[variant];
  const isDisabled = isLoading || disabled;

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={isDisabled}
      aria-busy={isLoading || undefined}
      className={cn(buttonVariants({ variant, size }), isLoading && styles.loading, cstyle, className)}
      {...props}
    >
      {isLoading ? (
        <>
          <svg
            className="animate-spin h-4 w-4"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
          <span>{loadingText}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
