import { clsx } from 'clsx';
import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

const control =
  'block w-full rounded-lg border bg-white px-3 text-sm text-stone-800 shadow-sm transition placeholder:text-stone-400 ' +
  'focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 disabled:bg-stone-100';

const borderFor = (error?: string) => (error ? 'border-red-400' : 'border-stone-300');

interface FieldProps {
  label: string;
  error?: string;
  hint?: string;
  children: (id: string) => ReactNode;
  className?: string;
}

export function Field({ label, error, hint, children, className }: FieldProps) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-stone-700">
        {label}
      </label>
      {children(id)}
      {error ? (
        <p className="mt-1 text-xs text-red-600" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1 text-xs text-stone-500">{hint}</p>
      ) : null}
    </div>
  );
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { error?: string };

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ error, className, ...props }, ref) {
  return <input ref={ref} aria-invalid={!!error} className={clsx(control, 'h-10', borderFor(error), className)} {...props} />;
});

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & { error?: string };

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select({ error, className, ...props }, ref) {
  return <select ref={ref} aria-invalid={!!error} className={clsx(control, 'h-10 pr-8', borderFor(error), className)} {...props} />;
});

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { error?: string };

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea({ error, className, ...props }, ref) {
  return <textarea ref={ref} aria-invalid={!!error} className={clsx(control, 'py-2', borderFor(error), className)} {...props} />;
});
