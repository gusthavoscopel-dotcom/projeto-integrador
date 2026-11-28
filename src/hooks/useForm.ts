import { useCallback, useState } from 'react';
import type { FieldErrors } from '@/utils/validators';
import { ApiError } from '@/services/api';

/**
 * Estado de formulário com validação: mostra o erro de um campo depois que
 * ele é tocado (ou após a primeira tentativa de envio).
 */
export function useForm<T extends object>(initial: T, validate: (values: T) => FieldErrors<T>) {
  const [values, setValues] = useState<T>(initial);
  const [touched, setTouched] = useState<Partial<Record<keyof T, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<FieldErrors<T>>({});
  const [submitting, setSubmitting] = useState(false);

  const clientErrors = validate(values);
  const errorFor = (field: keyof T) => (touched[field] || submitted ? serverErrors[field] ?? clientErrors[field] : undefined);

  const set = useCallback(<K extends keyof T>(field: K, value: T[K]) => {
    setValues((v) => ({ ...v, [field]: value }));
    setServerErrors((e) => ({ ...e, [field]: undefined }));
  }, []);

  const blur = (field: keyof T) => setTouched((t) => ({ ...t, [field]: true }));

  /** Valida, executa `action` e trata erros de campo vindos do servidor. Retorna true se deu certo. */
  async function submit(action: (values: T) => Promise<unknown>, onError?: (message: string) => void): Promise<boolean> {
    setSubmitted(true);
    const errors = validate(values);
    if (Object.values(errors).some(Boolean)) {
      onError?.('Revise os campos destacados.');
      return false;
    }
    setSubmitting(true);
    try {
      await action(values);
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.field) setServerErrors({ [err.field]: err.message } as FieldErrors<T>);
      onError?.((err as Error).message);
      return false;
    } finally {
      setSubmitting(false);
    }
  }

  const reset = (next: T) => {
    setValues(next);
    setTouched({});
    setSubmitted(false);
    setServerErrors({});
  };

  return { values, set, blur, errorFor, submit, submitting, reset };
}
