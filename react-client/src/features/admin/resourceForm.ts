import {
  isDifficulty,
  isoToLocalInput,
  LIMITS,
  localInputToIso,
  minorToUahInput,
  normalizeTags,
  parseStrictInt,
  uahToMinor,
  validateTags,
} from '../../shared/domain';
import type { Difficulty, Resource, ResourceWrite } from '../../shared/types';

/** Рядок тегу зі стабільним ключем: після видалення введення й фокус не «переїжджають». */
export interface TagRow {
  key: string;
  value: string;
}

/** Чернетка форми: усе зберігається рядками, як їх ввів користувач. */
export interface ResourceFormValues {
  title: string;
  description: string;
  categoryId: string;
  priceUah: string;
  available: string;
  startsAtLocal: string;
  difficulty: Difficulty | '';
  isActive: boolean;
  tags: TagRow[];
}

export type FieldName = 'title' | 'description' | 'categoryId' | 'priceUah' | 'available' | 'startsAtLocal' | 'difficulty' | 'tags';
export type FormErrors = Partial<Record<FieldName, string>> & { tagItems?: Record<number, string> };

/** Порядок полів для фокусування першого невалідного. */
export const FIELD_ORDER: FieldName[] = ['title', 'categoryId', 'priceUah', 'available', 'startsAtLocal', 'difficulty', 'description', 'tags'];

let tagCounter = 0;
export const newTagRow = (value = ''): TagRow => ({ key: `tag-${++tagCounter}`, value });

export function emptyFormValues(): ResourceFormValues {
  return {
    title: '',
    description: '',
    categoryId: '',
    priceUah: '0.00',
    available: '10',
    startsAtLocal: '',
    difficulty: '',
    isActive: true,
    tags: [],
  };
}

export function fromResource(resource: Resource): ResourceFormValues {
  return {
    title: resource.title,
    description: resource.description,
    categoryId: resource.categoryId,
    priceUah: minorToUahInput(resource.priceMinor),
    available: String(resource.available),
    startsAtLocal: isoToLocalInput(resource.details.startsAt),
    difficulty: resource.details.difficulty,
    isActive: resource.isActive,
    tags: resource.tags.map((t) => newTagRow(t)),
  };
}

/** Ті самі межі, що в Angular-клієнті та CONTRACT.md. */
export function validateResourceForm(values: ResourceFormValues): FormErrors {
  const errors: FormErrors = {};
  const title = values.title.trim();
  if (title.length < LIMITS.titleMin || title.length > LIMITS.titleMax) errors.title = `Назва: від ${LIMITS.titleMin} до ${LIMITS.titleMax} символів.`;
  if (values.description.trim().length > LIMITS.descriptionMax) errors.description = `Опис: до ${LIMITS.descriptionMax} символів.`;
  if (!values.categoryId) errors.categoryId = 'Оберіть вид творчості.';
  const price = uahToMinor(values.priceUah);
  if (price === null) errors.priceUah = 'Ціна — невід’ємне число, максимум 2 знаки після коми.';
  else if (price > LIMITS.priceMinorMax) errors.priceUah = 'Ціна не може перевищувати 1 000 000,00 грн.';
  const available = parseStrictInt(values.available);
  if (available === null || available > LIMITS.availableMax) errors.available = `Вільні місця — ціле число від 0 до ${LIMITS.availableMax}.`;
  if (!values.startsAtLocal) errors.startsAtLocal = 'Вкажіть дату й час початку.';
  else if (!localInputToIso(values.startsAtLocal)) errors.startsAtLocal = 'Некоректна дата або час.';
  if (!isDifficulty(values.difficulty)) errors.difficulty = 'Оберіть складність: початкова, середня або просунута.';
  const tagCheck = validateTags(values.tags.map((t) => t.value));
  if (tagCheck.list) errors.tags = tagCheck.list;
  if (Object.keys(tagCheck.items).length > 0) errors.tagItems = tagCheck.items;
  return errors;
}

export function hasErrors(errors: FormErrors): boolean {
  return FIELD_ORDER.some((f) => errors[f]) || Boolean(errors.tagItems && Object.keys(errors.tagItems).length);
}

/** Явне перетворення чернетки у DTO (гривні → копійки, локальний час → ISO з offset). Викликати лише після валідації. */
export function toResourceWrite(values: ResourceFormValues): ResourceWrite {
  return {
    title: values.title.trim(),
    description: values.description.trim(),
    categoryId: values.categoryId,
    priceMinor: uahToMinor(values.priceUah) ?? 0,
    available: parseStrictInt(values.available) ?? 0,
    isActive: values.isActive,
    tags: normalizeTags(values.tags.map((t) => t.value)),
    details: {
      startsAt: localInputToIso(values.startsAtLocal) ?? '',
      difficulty: values.difficulty as Difficulty,
    },
  };
}

/** Серверні fields → поля форми: «details.startsAt» → startsAtLocal тощо. */
export function mapServerFields(fields: Record<string, string>): FormErrors {
  const map: Record<string, FieldName> = {
    title: 'title',
    description: 'description',
    categoryId: 'categoryId',
    priceMinor: 'priceUah',
    available: 'available',
    'details.startsAt': 'startsAtLocal',
    'details.difficulty': 'difficulty',
    tags: 'tags',
  };
  const errors: FormErrors = {};
  for (const [key, message] of Object.entries(fields)) {
    const target = map[key] ?? (key.startsWith('tags') ? 'tags' : undefined);
    if (target) errors[target] = message;
  }
  return errors;
}

/** Чи відрізняється чернетка від збереженої моделі (dirty). */
export function isDirty(values: ResourceFormValues, baseline: ResourceFormValues): boolean {
  const strip = (v: ResourceFormValues) => JSON.stringify({ ...v, tags: v.tags.map((t) => t.value) });
  return strip(values) !== strip(baseline);
}
