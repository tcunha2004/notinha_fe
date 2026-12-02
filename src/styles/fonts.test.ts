import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

const root = resolve(__dirname, '../..');
const read = (file: string) => readFileSync(resolve(root, file), 'utf8');

it('loads no font from a third-party server', () => {
  expect(read('index.html')).not.toMatch(/googleapis|gstatic/);
});

it('self-hosts Archivo with a swap fallback and ships the file', () => {
  const css = read('src/styles/index.css');
  const face = css.match(/@font-face\s*{[^}]*}/)?.[0] ?? '';
  expect(face).toContain("font-family: 'Archivo'");
  expect(face).toContain('font-display: swap');
  const file = face.match(/url\('\/(fonts\/[^']+\.woff2)'\)/)?.[1];
  expect(file && existsSync(resolve(root, 'public', file))).toBe(true);
});
