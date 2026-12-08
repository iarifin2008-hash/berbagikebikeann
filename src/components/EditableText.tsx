import { useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react';

type SupportedTag = 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'span' | 'div';

interface EditableTextProps {
  as?: SupportedTag;
  value: string;
  dataPath: string;
  editable: boolean;
  multiline?: boolean;
  className?: string;
  placeholder?: string;
  onChange: (nextValue: string) => void;
}

/**
 * Komponen teks aman XSS.
 * - Untuk pengunjung biasa (editable = false): merender elemen teks polos tanpa atribut editor apa pun.
 * - Untuk developer di Mode Edit (editable = true): mendukung contentEditable inline, paste teks polos,
 *   Enter untuk menyimpan (judul) atau baris baru (paragraf), dan Escape untuk membatalkan.
 */
export function EditableText({
  as = 'span',
  value,
  dataPath,
  editable,
  multiline = false,
  className = '',
  placeholder = 'Klik untuk menulis...',
  onChange,
}: EditableTextProps) {
  const ref = useRef<HTMLElement | null>(null);
  const lastCommittedRef = useRef<string>(value);

  useEffect(() => {
    lastCommittedRef.current = value;
    const el = ref.current;
    if (el && document.activeElement !== el && el.textContent !== value) {
      el.textContent = value;
    }
  }, [value, editable]);

  if (!editable) {
    const Tag = as;
    return <Tag className={className}>{value}</Tag>;
  }

  const handlePaste = (e: ClipboardEvent<HTMLElement>) => {
    e.preventDefault();
    const plain = e.clipboardData.getData('text/plain');
    const normalized = multiline ? plain : plain.replace(/\r?\n+/g, ' ');
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    sel.deleteFromDocument();
    const textNode = document.createTextNode(normalized);
    sel.getRangeAt(0).insertNode(textNode);
    sel.collapseToEnd();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (ref.current) {
        ref.current.textContent = lastCommittedRef.current;
        ref.current.blur();
      }
      return;
    }

    if (e.key === 'Enter' && !multiline) {
      e.preventDefault();
      ref.current?.blur();
    }
  };

  const handleBlur = () => {
    const raw = ref.current?.textContent ?? '';
    const cleaned = multiline ? raw.replace(/\r\n/g, '\n').trim() : raw.replace(/\s+/g, ' ').trim();
    const next = cleaned || lastCommittedRef.current;
    if (ref.current && ref.current.textContent !== next) {
      ref.current.textContent = next;
    }
    if (next !== value) {
      lastCommittedRef.current = next;
      onChange(next);
    }
  };

  const Tag = as;
  return (
    <Tag
      ref={ref as never}
      data-path={dataPath}
      data-editable="true"
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label={`Edit ${dataPath}`}
      aria-multiline={multiline || undefined}
      title="Klik untuk mengedit teks ini"
      data-placeholder={placeholder}
      className={className}
      onPaste={handlePaste}
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
      onClick={(e) => {
        // Cegah tautan induk terbuka saat developer mengklik teks di dalam tombol/link
        e.stopPropagation();
      }}
    >
      {value}
    </Tag>
  );
}
