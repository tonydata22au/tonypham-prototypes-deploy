import { expect, test } from 'vitest';

test('arithmetic works', () => {
  expect(1 + 1).toBe(2);
});

test('home page is a component', async () => {
  expect((await import('@/app/page')).default).toBeTypeOf('function');
});
