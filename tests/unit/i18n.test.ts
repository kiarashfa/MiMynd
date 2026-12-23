import { test } from 'node:test';
import { expect } from '@playwright/test';
import { dirOf, localePath } from '../../src/i18n/config.ts';
import { createT, useT } from '../../src/i18n/index.ts';

test('English messages resolve', () => {
  const t = useT();
  expect(t('app.name')).toBe('MiMynd');
});

test('plural forms, placeholders and number formatting', () => {
  const t = createT(
    {
      days: { one: '{count} practice day', other: '{count} practice days' },
      hello: 'Hello, {name}.',
    },
    'en',
  );
  expect(t('days', { count: 1 })).toBe('1 practice day');
  expect(t('days', { count: 1234 })).toBe('1,234 practice days');
  expect(t('hello', { name: 'Sam' })).toBe('Hello, Sam.');
  expect(t('hello')).toBe('Hello, {name}.');
});

test('English has no prefix, other languages do', () => {
  expect(localePath('en', 'about/', '/MiMynd')).toBe('/MiMynd/about/');
  expect(localePath('de', '/about/', '/MiMynd/')).toBe('/MiMynd/de/about/');
  expect(localePath('en', '', '/MiMynd/')).toBe('/MiMynd/');
});

test('text direction', () => {
  expect(dirOf('en')).toBe('ltr');
  expect(dirOf('fa-IR')).toBe('rtl');
});
