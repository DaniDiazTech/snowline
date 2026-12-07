import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const katexPath = process.env.SNOWLINE_KATEX_PATH;
const { default: katex } = await import(katexPath ? pathToFileURL(katexPath).href : 'katex');
const slideFile = new URL('../index.html', import.meta.url);
const html = await readFile(slideFile, 'utf8');

// Each formula keeps its editable LaTeX alongside the generated MathML.
const formula = /(<(span|p)\b[^>]*\bdata-tex="([^"]+)"[^>]*>)(?:\s*<math\b[\s\S]*?<\/math>)?\s*(<\/\2>)/g;
const updated = html.replace(formula, (_, opening, tag, tex, closing) => {
  const markup = katex.renderToString(tex, { output: 'mathml', throwOnError: true, displayMode: tag === 'p' });
  const math = markup.match(/<math\b[\s\S]*?<\/math>/)?.[0];
  if (!math) throw new Error('KaTeX produced no MathML for ' + tex);
  return opening + math + closing;
});

if (updated !== html) await writeFile(slideFile, updated);
