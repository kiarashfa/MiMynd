import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';

test('the built pages contain no long dash', () => {
  let output = '';
  try {
    execFileSync(process.execPath, ['scripts/check-text.mjs', 'dist'], {
      encoding: 'utf8',
      stdio: 'pipe',
    });
  } catch (error) {
    output = String((error as { stderr?: string }).stderr ?? error);
  }
  expect(output).toBe('');
});
