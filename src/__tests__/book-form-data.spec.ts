import { describe, expect, it } from 'vitest';

import { currentUtcYear } from '@/model/dto/book-write.request';
import {
  BookFormLocalData,
  bookFormErrorKey,
  bookFormFields,
} from '@/model/localData/book-form.data';

const detail = {
  id: '01936abc-7def-7000-8000-123456789abc',
  title: 'Duna',
  author: { givenNames: 'Frank', familyName: 'Herbert' },
  publicationYear: 1965,
  rating: 4.5,
  annotation: 'Pouštní planeta.',
  createdAt: '2026-01-02T12:34:56.123456Z',
  updatedAt: '2026-01-02T12:34:56.123456Z',
};

describe('book form data', () => {
  it('reports every invalid field at once without producing a request body', () => {
    const data = new BookFormLocalData();
    data.values.title = '   ';
    data.values.rating = 4.3;
    data.values.annotation = 'x'.repeat(10_001);
    const result = data.parse();
    expect(result.book).toBeNull();
    expect(Object.keys(result.errors).sort()).toEqual([
      'annotation',
      'author.familyName',
      'publicationYear',
      'rating',
      'title',
    ]);
  });

  it('normalises whitespace and maps empty optional fields like the server', () => {
    const data = new BookFormLocalData();
    data.values = {
      title: '  Válka   s mloky ',
      author: { givenNames: '  ', familyName: ' Čapek ' },
      publicationYear: 1936,
      annotation: '   ',
      rating: null,
    };
    expect(data.parse()).toEqual({
      book: {
        title: 'Válka s mloky',
        author: { givenNames: '', familyName: 'Čapek' },
        publicationYear: 1936,
        annotation: null,
        rating: null,
      },
      errors: {},
    });
  });

  it('keeps annotation paragraphs as plain text', () => {
    const data = new BookFormLocalData(detail);
    data.values.annotation = 'První odstavec.\n\n  Druhý.';
    expect(data.parse().book?.annotation).toBe('První odstavec.\n\n  Druhý.');
  });

  it.each([
    [0.5, true],
    [5, true],
    [0, false],
    [5.5, false],
    [2.25, false],
  ])('accepts rating %s: %s', (rating, valid) => {
    const data = new BookFormLocalData(detail);
    data.values.rating = rating;
    expect(Boolean(data.parse().book)).toBe(valid);
  });

  it.each([
    [1, true],
    [currentUtcYear(), true],
    [currentUtcYear() + 1, false],
    [0, false],
    [1965.5, false],
  ])('accepts year %s: %s', (year, valid) => {
    const data = new BookFormLocalData(detail);
    data.values.publicationYear = year;
    expect(Boolean(data.parse().book)).toBe(valid);
  });

  it('rejects text longer than 255 characters before normalisation', () => {
    const data = new BookFormLocalData(detail);
    data.values.title = 'a'.repeat(255);
    expect(data.parse().book).not.toBeNull();
    data.values.title = 'a'.repeat(256);
    expect(data.parse().errors.title).toBeDefined();
  });

  it('starts from a copy of the detail and tracks unsaved changes', () => {
    const data = new BookFormLocalData(detail);
    expect(data.dirty).toBe(false);
    data.values.author.givenNames = 'F.';
    expect(detail.author.givenNames).toBe('Frank');
    expect(data.dirty).toBe(true);
    data.reset();
    expect(data.dirty).toBe(false);
    expect(data.values.author.givenNames).toBe('Frank');
  });
});

describe('book form fields', () => {
  it('derives every leaf path and error key from the write schema', () => {
    expect([...bookFormFields].sort()).toEqual([
      'annotation',
      'author.familyName',
      'author.givenNames',
      'publicationYear',
      'rating',
      'title',
    ]);
    expect(bookFormErrorKey('author.familyName')).toBe('bookForm.errors.familyName');
  });
});
