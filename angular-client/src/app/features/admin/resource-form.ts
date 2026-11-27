import { AbstractControl, FormArray, FormControl, FormGroup, NonNullableFormBuilder, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { isDifficulty, isoToLocalInput, LIMITS, localInputToIso, minorToUahInput, uahToMinor } from '../../core/domain';
import type { Difficulty, Resource, ResourceWrite } from '../../core/models';

/** Типізована модель форми редактора творчого заняття. */
export type ResourceForm = FormGroup<{
  title: FormControl<string>;
  description: FormControl<string>;
  categoryId: FormControl<string>;
  priceUah: FormControl<string>;
  available: FormControl<number>;
  isActive: FormControl<boolean>;
  details: FormGroup<{
    startsAt: FormControl<string>;
    difficulty: FormControl<Difficulty | ''>;
  }>;
  tags: FormArray<FormControl<string>>;
}>;

// ---------- Власні validators (однакові межі з React-клієнтом) ----------

/** Сума в гривнях: невід'ємна, максимум 2 знаки, не більше 1 000 000,00 грн. */
export const priceUahValidator: ValidatorFn = (c: AbstractControl<string>) => {
  const minor = uahToMinor(c.value ?? '');
  if (minor === null) return { priceFormat: 'Ціна — невід’ємне число, максимум 2 знаки після коми.' };
  if (minor > LIMITS.priceMinorMax) return { priceMax: 'Ціна не може перевищувати 1 000 000,00 грн.' };
  return null;
};

/** details.difficulty: лише Beginner / Intermediate / Advanced. */
export const difficultyValidator: ValidatorFn = (c: AbstractControl<string>) =>
  isDifficulty(c.value) ? null : { difficulty: 'Оберіть складність: початкова, середня або просунута.' };

/** details.startsAt: валідний локальний момент, який перетворюється в ISO з offset. */
export const startsAtValidator: ValidatorFn = (c: AbstractControl<string>) => {
  if (!c.value) return { required: 'Вкажіть дату й час початку.' };
  return localInputToIso(c.value) ? null : { startsAt: 'Некоректна дата або час.' };
};

/** Один тег: після trim 1..24 символи. */
export const tagItemValidator: ValidatorFn = (c: AbstractControl<string>) => {
  const v = (c.value ?? '').trim();
  if (v.length < LIMITS.tagMin) return { tagEmpty: 'Тег не може бути порожнім.' };
  if (v.length > LIMITS.tagMax) return { tagLength: `Тег має містити до ${LIMITS.tagMax} символів.` };
  return null;
};

/** Список тегів: 0..5 і без дублів без урахування регістру («Web» = « web »). */
export const tagsArrayValidator: ValidatorFn = (c: AbstractControl<string[]>) => {
  const values = (c.value ?? []).map((t) => t.trim().toLocaleLowerCase('uk-UA')).filter(Boolean);
  const errors: ValidationErrors = {};
  if ((c.value ?? []).length > LIMITS.tagsMax) errors['tagsMax'] = `Не більше ${LIMITS.tagsMax} тегів.`;
  const duplicate = values.find((v, i) => values.indexOf(v) !== i);
  if (duplicate) errors['tagsDuplicate'] = `Дубль тегу «${duplicate}» (регістр не враховується).`;
  return Object.keys(errors).length ? errors : null;
};

/** Усі текстові помилки control через пробіл (для списку тегів може бути кілька порушень одночасно). */
export function allErrorMessages(errors: ValidationErrors | null | undefined): string | null {
  if (!errors) return null;
  const texts = Object.values(errors).filter((v): v is string => typeof v === 'string');
  return texts.length ? texts.join(' ') : firstErrorMessage(errors);
}

export function firstErrorMessage(errors: ValidationErrors | null | undefined): string | null {
  if (!errors) return null;
  if (errors['server']) return String(errors['server']);
  if (errors['required'] && typeof errors['required'] !== 'string') return 'Обов’язкове поле.';
  if (errors['minlength'] || errors['maxlength']) return `Назва: від ${LIMITS.titleMin} до ${LIMITS.titleMax} символів.`;
  if (errors['min'] || errors['max']) return `Значення поза межами контракту (0–${LIMITS.availableMax}).`;
  const first = Object.values(errors).find((v) => typeof v === 'string');
  return (first as string | undefined) ?? 'Некоректне значення.';
}

export function createResourceForm(fb: NonNullableFormBuilder): ResourceForm {
  return fb.group({
    title: fb.control('', [Validators.required, Validators.minLength(LIMITS.titleMin), Validators.maxLength(LIMITS.titleMax)]),
    description: fb.control('', [Validators.maxLength(LIMITS.descriptionMax)]),
    categoryId: fb.control('', [Validators.required]),
    priceUah: fb.control('0.00', [priceUahValidator]),
    available: fb.control(10, [Validators.required, Validators.min(0), Validators.max(LIMITS.availableMax), Validators.pattern(/^\d+$/)]),
    isActive: fb.control(true),
    details: fb.group({
      startsAt: fb.control('', [startsAtValidator]),
      difficulty: fb.control<Difficulty | ''>('', [difficultyValidator]),
    }),
    tags: fb.array<FormControl<string>>([], [tagsArrayValidator]),
  });
}

export function tagControl(fb: NonNullableFormBuilder, value = ''): FormControl<string> {
  return fb.control(value, [tagItemValidator]);
}

/** DTO → значення форми (для reset після load / успішного save). */
export function toFormValue(resource: Resource) {
  return {
    title: resource.title,
    description: resource.description,
    categoryId: resource.categoryId,
    priceUah: minorToUahInput(resource.priceMinor),
    available: resource.available,
    isActive: resource.isActive,
    details: { startsAt: isoToLocalInput(resource.details.startsAt), difficulty: resource.details.difficulty },
  };
}

/** Повний reset: значення й кількість controls у FormArray тегів, стан pristine/untouched. */
export function resetFormFrom(form: ResourceForm, fb: NonNullableFormBuilder, resource: Resource): void {
  form.controls.tags.clear({ emitEvent: false });
  resource.tags.forEach((t) => form.controls.tags.push(tagControl(fb, t), { emitEvent: false }));
  form.reset({ ...toFormValue(resource), tags: resource.tags });
}

/**
 * Значення форми → DTO. getRawValue() — свідомо: бере й disabled-поля, але службових id/version
 * у формі немає взагалі, тож у body вони не потраплять.
 */
export function toResourceWrite(form: ResourceForm): ResourceWrite {
  const v = form.getRawValue();
  return {
    title: v.title.trim(),
    description: v.description.trim(),
    categoryId: v.categoryId,
    priceMinor: uahToMinor(v.priceUah) ?? 0,
    available: v.available,
    isActive: v.isActive,
    tags: v.tags.map((t) => t.trim()),
    details: { startsAt: localInputToIso(v.details.startsAt) ?? '', difficulty: v.details.difficulty as Difficulty },
  };
}

/** Серверні fields → controls форми. */
export function applyServerErrors(form: ResourceForm, fields: Record<string, string>): void {
  const map: Record<string, AbstractControl> = {
    title: form.controls.title,
    description: form.controls.description,
    categoryId: form.controls.categoryId,
    priceMinor: form.controls.priceUah,
    available: form.controls.available,
    tags: form.controls.tags,
    'details.startsAt': form.controls.details.controls.startsAt,
    'details.difficulty': form.controls.details.controls.difficulty,
  };
  for (const [key, message] of Object.entries(fields)) {
    const control = map[key] ?? (key.startsWith('tags') ? form.controls.tags : undefined);
    if (control) {
      control.setErrors({ ...(control.errors ?? {}), server: message });
      control.markAsTouched();
    }
  }
}

/** Лише змінені поля — незмінений available не перезаписує резерви інших клієнтів. */
export function diffPatch(next: ResourceWrite, base: ResourceWrite): Partial<ResourceWrite> {
  const patch: Partial<ResourceWrite> = {};
  (Object.keys(next) as Array<keyof ResourceWrite>).forEach((key) => {
    if (JSON.stringify(next[key]) !== JSON.stringify(base[key])) (patch as Record<string, unknown>)[key] = next[key];
  });
  return patch;
}

export function resourceToWrite(r: Resource): ResourceWrite {
  return { title: r.title, description: r.description, categoryId: r.categoryId, priceMinor: r.priceMinor, available: r.available, isActive: r.isActive, tags: r.tags, details: r.details };
}
