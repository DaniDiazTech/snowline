import { readFile, writeFile } from 'node:fs/promises';

const file = new URL('../index.html', import.meta.url);
const [html, css] = await Promise.all([
  readFile(file, 'utf8'),
  readFile(new URL('../architecture.css', import.meta.url), 'utf8'),
]);
const block = /<style id="architecture-styles">[\s\S]*?<\/style>/;
if (!block.test(html)) throw new Error('Missing architecture style block');
const updated = html.replace(block, () => '<style id="architecture-styles">\n' + css.trimEnd() + '\n  </style>');
if (updated !== html) await writeFile(file, updated);
