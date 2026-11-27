import { useEffect, useRef } from 'react';
import { LIMITS } from '../../shared/domain';
import { FieldError } from '../../shared/ui/FieldError';
import { newTagRow, type TagRow } from './resourceForm';

interface Props {
  tags: TagRow[];
  listError?: string;
  itemErrors?: Record<number, string>;
  onChange: (tags: TagRow[]) => void;
}

/**
 * Редактор тегів. key={row.key} — стабільний ідентифікатор рядка, а не індекс:
 * після видалення другого рядка введення третього не переходить у другий, а фокус
 * переводиться на кнопку «Додати тег» (а не на випадковий сусідній input).
 */
export function TagsEditor({ tags, listError, itemErrors = {}, onChange }: Props) {
  const addRef = useRef<HTMLButtonElement>(null);
  const inputs = useRef(new Map<string, HTMLInputElement>());
  /** Ключ рядка, який треба сфокусувати після наступного commit (не стан: не впливає на render). */
  const focusKey = useRef<string | null>(null);

  // Детерміновано: effect виконується одразу після commit нового рядка (без rAF-таймера).
  useEffect(() => {
    if (focusKey.current) {
      inputs.current.get(focusKey.current)?.focus();
      focusKey.current = null;
    }
  }, [tags]);

  const add = () => {
    const row = newTagRow();
    focusKey.current = row.key;
    onChange([...tags, row]);
  };

  return (
    <fieldset className="field" aria-describedby="tags-err">
      <legend>
        Теги ({tags.length}/{LIMITS.tagsMax})
      </legend>
      <ul className="tag-rows">
        {tags.map((row, index) => (
          <li key={row.key}>
            <label htmlFor={`tag-${row.key}`} className="sr-only">
              Тег {index + 1}
            </label>
            <input
              id={`tag-${row.key}`}
              ref={(el) => {
                if (el) inputs.current.set(row.key, el);
                else inputs.current.delete(row.key);
              }}
              value={row.value}
              maxLength={40}
              aria-invalid={Boolean(itemErrors[index])}
              aria-describedby={`tag-err-${row.key}`}
              onChange={(e) => onChange(tags.map((t) => (t.key === row.key ? { ...t, value: e.target.value } : t)))}
            />
            <button
              type="button"
              aria-label={`Видалити тег ${index + 1}${row.value ? ` «${row.value}»` : ''}`}
              onClick={() => {
                onChange(tags.filter((t) => t.key !== row.key));
                addRef.current?.focus();
              }}
            >
              ✕
            </button>
            <FieldError id={`tag-err-${row.key}`} message={itemErrors[index]} />
          </li>
        ))}
      </ul>
      {/* Кнопку не вимикаємо на 5 тегах: шостий можна додати, щоб побачити й виправити помилку. */}
      <button type="button" ref={addRef} onClick={add}>
        + Додати тег
      </button>
      <FieldError id="tags-err" message={listError} />
    </fieldset>
  );
}
