import { useRef, useState, type DragEvent } from 'react';
import { FileText, ImageIcon, UploadCloud, X } from 'lucide-react';
import type { Attachment } from '@/types';
import { cn } from '@/utils/cn';
import { formatBytes } from '@/utils/format';
import { MAX_ATTACHMENTS, validateAttachment } from '@/services/validation';

interface FileUploadProps {
  value: Attachment[];
  onChange: (files: Attachment[]) => void;
  onError?: (message: string) => void;
}

interface Pending extends Attachment {
  progress: number;
}

const readAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = reject;
    r.readAsDataURL(file);
  });

/**
 * Upload VISUAL: lê o arquivo no navegador, mostra pré-visualização e uma
 * barra de progresso simulada. INTEGRAÇÃO: enviar `File` via FormData no
 * POST do chamado ou num endpoint /uploads que devolva a URL do arquivo.
 */
export function FileUpload({ value, onChange, onError }: FileUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [pending, setPending] = useState<Pending[]>([]);

  async function addFiles(list: FileList | null) {
    if (!list?.length) return;
    const files = Array.from(list);
    const room = MAX_ATTACHMENTS - value.length - pending.length;
    if (files.length > room) onError?.(`Você pode anexar até ${MAX_ATTACHMENTS} arquivos por chamado.`);

    const accepted: Attachment[] = [];
    for (const file of files.slice(0, Math.max(0, room))) {
      const error = validateAttachment(file);
      if (error) {
        onError?.(error);
        continue;
      }
      // Pré-visualização só para imagens pequenas (o localStorage tem pouco espaço)
      const previewUrl = file.type.startsWith('image/') && file.size < 700_000 ? await readAsDataUrl(file) : undefined;
      accepted.push({
        id: `att-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
        name: file.name,
        size: file.size,
        type: file.type,
        previewUrl,
      });
    }
    if (!accepted.length) return;

    // Progresso simulado
    setPending((p) => [...p, ...accepted.map((a) => ({ ...a, progress: 8 }))]);
    let progress = 8;
    const timer = setInterval(() => {
      progress = Math.min(100, progress + 18 + Math.random() * 20);
      setPending((p) => p.map((x) => (accepted.some((a) => a.id === x.id) ? { ...x, progress } : x)));
      if (progress >= 100) {
        clearInterval(timer);
        setPending((p) => p.filter((x) => !accepted.some((a) => a.id === x.id)));
        onChange([...value, ...accepted]);
      }
    }, 140);
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    addFiles(e.dataTransfer.files);
  };

  const items: Pending[] = [...value.map((v) => ({ ...v, progress: 100 })), ...pending];

  return (
    <div className="space-y-2">
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          'focus-ring flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed px-4 py-6 text-center transition',
          dragging ? 'border-brand-500 bg-brand-50' : 'border-line-strong bg-subtle/40 hover:border-brand-500/60 hover:bg-subtle',
        )}
      >
        <UploadCloud className={cn('mb-1 h-6 w-6', dragging ? 'text-brand-600' : 'text-faint')} />
        <p className="text-sm text-ink-2">
          <span className="font-semibold text-brand-600">Escolha um arquivo</span> ou arraste para cá
        </p>
        <p className="text-xs text-muted">Imagem, PDF ou documento do Office, até 5 MB cada</p>
        <input
          ref={inputRef}
          type="file"
          multiple
          className="sr-only"
          accept="image/*,.pdf,.txt,.doc,.docx,.xls,.xlsx"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      {items.length > 0 && (
        <ul className="grid gap-2 sm:grid-cols-2">
          {items.map((f) => (
            <li key={f.id} className="flex items-center gap-3 rounded-md border border-line bg-surface p-2">
              {f.previewUrl ? (
                <img src={f.previewUrl} alt="" className="h-10 w-10 shrink-0 rounded object-cover" />
              ) : (
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-subtle text-muted">
                  {f.type.startsWith('image/') ? <ImageIcon className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{f.name}</p>
                {f.progress < 100 ? (
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-subtle">
                    <div className="h-full rounded-full bg-brand-600 transition-[width] duration-150" style={{ width: `${f.progress}%` }} />
                  </div>
                ) : (
                  <p className="text-xs text-muted">{formatBytes(f.size)}</p>
                )}
              </div>
              {f.progress >= 100 && (
                <button
                  type="button"
                  onClick={() => onChange(value.filter((v) => v.id !== f.id))}
                  className="focus-ring rounded p-1 text-faint hover:bg-subtle hover:text-red-600"
                  aria-label={`Remover ${f.name}`}
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
