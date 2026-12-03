import type { InputHTMLAttributes } from 'react';

export interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  isPassword?: boolean;
  hasError?: boolean;
}

export function TextInput({
  isPassword,
  hasError = false,
  type = 'text',
  className = '',
  ...props
}: TextInputProps) {
  const resolvedType =
    isPassword === true ? 'password' : isPassword === false ? 'text' : type;

  const borderClasses = hasError
    ? 'border-danger focus:border-danger focus:ring-danger/20'
    : 'border-divider focus:border-brand focus:ring-brand/20';

  return (
    <input
      type={resolvedType}
      aria-invalid={hasError || undefined}
      className={`w-full bg-input border rounded-lg px-3.5 py-2.5 text-sm text-primary placeholder-accent-color/70 outline-none transition-colors focus:ring-2 disabled:opacity-60 disabled:cursor-not-allowed ${borderClasses} ${className}`.trim()}
      {...props}
    />
  );
}
