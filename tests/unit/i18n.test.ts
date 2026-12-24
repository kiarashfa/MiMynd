import { test } from 'node:test';
import { expect } from '@playwright/test';
import { dirOf, localePath, localePaths } from '../../src/i18n/config.ts';
import { digits, latinDigits } from '../../src/i18n/digits.ts';
import en from '../../src/i18n/en.ts';
import { CLOUD_MESSAGES } from '../../src/lib/cloud/errors.ts';
import { createT, useT } from '../../src/i18n/index.ts';
import { messagesFile, translationOf, useT as serverT } from '../../src/i18n/server.ts';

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

test('every page is built once in every language, English at the plain address', () => {
  expect(localePaths().map((p) => p.params.locale)).toEqual([undefined, 'fa']);
});

test('digits follow the language, and typed ones are understood', () => {
  expect(digits('1:05', 'en')).toBe('1:05');
  expect(digits('1:05', 'fa')).toBe('۱:۰۵');
  expect(digits(1234, 'fa')).toBe('۱۲۳۴');
  expect(digits(7, 'fa-u-nu-latn')).toBe('7');
  expect(latinDigits('۱۲ and ٣٤ and 56')).toBe('12 and 34 and 56');
});

test('numbers in a message get the digits of the language, other text stays as it is', () => {
  const t = createT({ a: '{n}', b: '{id}' }, 'fa');
  expect(t('a', { n: 12 })).toBe('۱۲');
  expect(t('a', { n: '12:30' })).toBe('۱۲:۳۰');
  expect(t('b', { id: '4F2A' })).toBe('4F2A');
});

test('every message is translated, and nothing else', () => {
  expect(serverT('fa')('nav.today')).toBe('امروز');
  expect(Object.keys(translationOf('fa')).sort()).toEqual(Object.keys(en).sort());
});

test('the cloud errors are the words of the shared core', () => {
  for (const [code, text] of Object.entries(CLOUD_MESSAGES))
    expect(en[`cloud.error.${code}` as keyof typeof en]).toBe(text);
});

test('translations keep the placeholders of the English message', () => {
  const holes = (m: unknown) =>
    new Set([...JSON.stringify(m).matchAll(/\{(\w+)\}/g)].map((x) => x[1]));
  for (const [key, message] of Object.entries(translationOf('fa'))) {
    const allowed = holes(en[key as keyof typeof en]);
    for (const hole of holes(message)) expect(allowed, key).toContain(hole);
    // Persian uses the form "one" for 0 too, so it must show the number it is given.
    if (typeof message !== 'string' && message.one) expect(message.one, key).toContain('{count}');
  }
});

test('the messages of a language are a script of their own; English has none', () => {
  expect(messagesFile('en')).toBeUndefined();
  expect(messagesFile('fa')?.name).toMatch(/^fa\.[0-9a-f]{8}$/);
  expect(messagesFile('fa')?.body).toMatch(/^globalThis\.mimyndMessages=\{/);
});

test('Persian spelling: no hamza above a final he, no Arabic ye or kaf, no Latin digits', () => {
  for (const [key, message] of Object.entries(translationOf('fa'))) {
    // A4 is the name of a paper size.
    const text = [message]
      .flatMap((m) => (typeof m === 'string' ? m : Object.values(m)))
      .join(' ')
      .replace(/\{\w+\}|A4/g, '');
    expect(text, key).not.toMatch(/ه\u0654|\u06c0|[يك]|[0-9]| · /);
  }
});

test('with Latin digits, those written in a Persian message change too', () => {
  const t = createT({ a: 'از ۱ تا {n}' }, 'fa-u-nu-latn');
  expect(t('a', { n: 120 })).toBe('از 1 تا 120');
});
