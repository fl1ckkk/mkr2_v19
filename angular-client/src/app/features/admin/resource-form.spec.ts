import { TestBed } from '@angular/core/testing';
import { FormControl, NonNullableFormBuilder } from '@angular/forms';
import { createResourceForm, difficultyValidator, priceUahValidator, tagControl, tagsArrayValidator, toResourceWrite } from './resource-form';

// A-T01: власні validators на валідному, невалідному і граничному вводі.
describe('A-T01 validators редактора творчого заняття', () => {
  it('difficulty приймає лише enum варіанта', () => {
    expect(difficultyValidator(new FormControl('Beginner'))).toBeNull();
    expect(difficultyValidator(new FormControl('Advanced'))).toBeNull();
    expect(difficultyValidator(new FormControl(''))).toEqual({ difficulty: expect.any(String) });
    expect(difficultyValidator(new FormControl('beginner'))).not.toBeNull(); // регістр важливий для API
  });

  it('ціна: 0 і 2 знаки — валідні; від’ємна, 3 знаки і понад межу — ні', () => {
    expect(priceUahValidator(new FormControl('0'))).toBeNull();
    expect(priceUahValidator(new FormControl('159,50'))).toBeNull();
    expect(priceUahValidator(new FormControl('1000000.00'))).toBeNull();
    expect(priceUahValidator(new FormControl('-1'))).toHaveProperty('priceFormat');
    expect(priceUahValidator(new FormControl('1.234'))).toHaveProperty('priceFormat');
    expect(priceUahValidator(new FormControl('1000000.01'))).toHaveProperty('priceMax');
  });

  it('FormArray тегів: порожній, 25 символів, «Web»/« web » і шостий тег відхиляються; reset не губить теги', () => {
    const fb = TestBed.inject(NonNullableFormBuilder);
    const form = createResourceForm(fb);
    ['Web', ' web ', '  ', 'x'.repeat(25)].forEach((t) => form.controls.tags.push(tagControl(fb, t)));
    expect(form.controls.tags.errors).toHaveProperty('tagsDuplicate');
    expect(form.controls.tags.at(2).errors).toHaveProperty('tagEmpty');
    expect(form.controls.tags.at(3).errors).toHaveProperty('tagLength');
    expect(tagsArrayValidator(new FormControl(['a', 'b', 'c', 'd', 'e', 'f']))).toHaveProperty('tagsMax');
    expect(tagsArrayValidator(new FormControl(['a', 'b', 'c', 'd', 'x'.repeat(24)]))).toBeNull();
  });

  it('getRawValue → DTO: гривні в копійки, без службових id/version, теги після trim', () => {
    const fb = TestBed.inject(NonNullableFormBuilder);
    const form = createResourceForm(fb);
    form.patchValue({ title: ' Акварель ', categoryId: 'cat-02', priceUah: '0', available: 0, details: { startsAt: '2026-12-10T18:30', difficulty: 'Beginner' } });
    form.controls.tags.push(tagControl(fb, ' вечір '));
    expect(form.valid).toBe(true);
    const dto = toResourceWrite(form);
    expect(dto).toMatchObject({ title: 'Акварель', priceMinor: 0, available: 0, tags: ['вечір'], details: { difficulty: 'Beginner' } });
    expect(dto.details.startsAt).toMatch(/^2026-12-10T18:30:00[+-]\d{2}:\d{2}$/);
    expect(dto).not.toHaveProperty('id');
    expect(dto).not.toHaveProperty('version');

    // V19-A3: reset() без аргументів на NonNullable controls повертає початкові значення, а не null.
    form.controls.details.controls.difficulty.setValue('Advanced');
    form.controls.priceUah.setValue('999');
    form.reset();
    expect(form.controls.details.controls.difficulty.value).toBe('');
    expect(form.controls.priceUah.value).toBe('0.00');
    expect(form.pristine).toBe(true);
  });
});
