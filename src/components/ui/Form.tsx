import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { AlertCircle, ChevronDown, Search, X } from 'lucide-react';
import { cn } from '@/utils/cn';

const control =
  'w-full rounded-md border bg-surface text-base text-ink placeholder:text-faint transition-[border-color,box-shadow] outline-none disabled:cursor-not-allowed disabled:bg-subtle disabled:text-muted';
const controlState = (invalid?: boolean) =>
  invalid
    ? 'border-red-500/80 focus:border-red-500 focus:shadow-[0_0_0_3px_rgb(239_68_68/0.16)]'
    : 'border-line hover:border-line-strong focus:border-brand-500 focus:shadow-ring';

interface FieldProps {
  label?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  optional?: boolean;
  className?: string;
  children: (id: string, describedBy?: string) => ReactNode;
}

/** Envolve um controle com rótulo, dica e mensagem de erro acessíveis. */
export function Field({ label, hint, error, required, optional, className, children }: FieldProps) {
  const id = useId();
  const msgId = `${id}-msg`;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="label-text flex items-baseline gap-1">
          {label}
          {required && <span className="text-red-500" aria-hidden>*</span>}
          {optional && <span className="text-xs font-normal text-faint">(opcional)</span>}
        </label>
      )}
      {children(id, error || hint ? msgId : undefined)}
      {error ? (
        <p id={msgId} className="flex items-start gap-1.5 text-xs text-red-600 dark:text-red-400">
          <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      ) : hint ? (
        <p id={msgId} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { invalid, leading, trailing, className, ...rest },
  ref,
) {
  return (
    <div className="relative flex items-center">
      {leading && <span className="pointer-events-none absolute left-3 text-faint">{leading}</span>}
      <input
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(control, controlState(invalid), 'h-9 px-3', !!leading && 'pl-9', !!trailing && 'pr-9', className)}
        {...rest}
      />
      {trailing && <span className="absolute right-2.5 flex items-center text-faint">{trailing}</span>}
    </div>
  );
});

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea({ invalid, className, ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(control, controlState(invalid), 'min-h-[96px] resize-y px-3 py-2 leading-relaxed', className)}
      {...rest}
    />
  );
});

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
  options: { value: string; label: string }[];
  placeholder?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { invalid, options, placeholder, className, ...rest },
  ref,
) {
  return (
    <div className="relative">
      <select
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(control, controlState(invalid), 'h-9 cursor-pointer appearance-none pl-3 pr-9', className)}
        {...rest}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
    </div>
  );
});

interface SearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  value: string;
  onChange: (value: string) => void;
}

export function SearchInput({ value, onChange, className, placeholder = 'Pesquisar…', ...rest }: SearchInputProps) {
  return (
    <div className={cn('relative', className)}>
      <Input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        leading={<Search className="h-4 w-4" />}
        className="[&::-webkit-search-cancel-button]:hidden"
        trailing={
          value ? (
            <button
              type="button"
              onClick={() => onChange('')}
              className="focus-ring rounded p-0.5 text-faint hover:bg-subtle hover:text-ink"
              aria-label="Limpar pesquisa"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : undefined
        }
        {...rest}
      />
    </div>
  );
}

interface SwitchProps {
  checked: boolean;
  onChange: (value: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  id?: string;
}

export function Switch({ checked, onChange, label, description, disabled, id }: SwitchProps) {
  const autoId = useId();
  const switchId = id ?? autoId;
  const toggle = (
    <button
      id={switchId}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'focus-ring relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-50',
        checked ? 'bg-brand-600' : 'bg-line-strong',
      )}
    >
      <span
        className={cn(
          'inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200',
          checked ? 'translate-x-[18px]' : 'translate-x-0.5',
        )}
      />
    </button>
  );
  if (!label) return toggle;
  return (
    <div className="flex items-start justify-between gap-4">
      <label htmlFor={switchId} className="cursor-pointer">
        <span className="block text-base font-medium text-ink">{label}</span>
        {description && <span className="mt-0.5 block text-sm text-muted">{description}</span>}
      </label>
      {toggle}
    </div>
  );
}

export function Checkbox({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <label className={cn('inline-flex cursor-pointer items-center gap-2', disabled && 'cursor-not-allowed opacity-50')}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="focus-ring h-4 w-4 cursor-pointer rounded border-line-strong accent-brand-600"
        aria-label={label}
      />
      <span className="sr-only">{label}</span>
    </label>
  );
}
