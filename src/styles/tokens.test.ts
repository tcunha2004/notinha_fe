import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { compile } from 'tailwindcss';
import { expect, it } from 'vitest';

// The ring picks its colors with a var() built at runtime, so no class names them. Tailwind drops
// unused theme variables, which would leave the light theme's ring without color.
it('emits the category ring colors even though no utility uses them', async () => {
  const require = createRequire(import.meta.url);
  const { build } = await compile(readFileSync(resolve(__dirname, 'index.css'), 'utf8'), {
    loadStylesheet: async (id, base) => {
      const path = require.resolve(id === 'tailwindcss' ? 'tailwindcss/index.css' : id);
      return { path, base, content: readFileSync(path, 'utf8') };
    },
  });
  const css = build([]);
  const light = ['#e5484d', '#30a46c', '#0090ff', '#f2a12c', '#8e4ec6', '#12a594', '#d6409f'];
  light.forEach((color, i) => expect(css).toContain(`--color-categoria-${i + 1}: ${color};`));
});
