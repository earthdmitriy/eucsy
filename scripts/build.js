/**
 * Packs index.html, the stylesheet and all modules into dist/eucsy.html, one file that
 * opens with a double-click. Browsers refuse ES modules from file://, so each module
 * becomes a function scope. Handles only the import/export forms used in this project.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const order = [], seen = new Set(), given = new Map(); // given: the names that each module exports

function visit(file) {
  if (seen.has(file)) return;
  seen.add(file);
  const id = (f) => JSON.stringify(relative(root, f));
  let src = readFileSync(file, 'utf8');
  src = src.replace(/^import \{([^}]+)\} from '([^']+)';$/gm, (_, names, from) => {
    const dep = resolve(dirname(file), from);
    visit(dep);
    for (const name of names.split(',')) if (!given.get(dep).includes(name.trim())) throw new Error(`${file} imports ${name.trim()}, which ${from} does not export in a way that this script understands`);
    return `const {${names}} = M[${id(dep)}];`;
  });
  const names = [];
  src = src.replace(/^export (const|class|function) (\w+)/gm, (_, kind, name) => { names.push(name); return `${kind} ${name}`; });
  if (/^(import|export)\b/m.test(src)) throw new Error(`Unsupported import/export in ${file}`);
  given.set(file, names);
  order.push(`M[${id(file)}] = (() => {\n${src}\nreturn { ${names.join(', ')} };\n})();`);
}
visit(join(root, 'src/ui/main.js'));

const js = `'use strict';\nconst M = {};\n${order.join('\n')}`.replaceAll('</script', '<\\/script');
new Function(js); // stops here if the packed code cannot be read
const html = readFileSync(join(root, 'index.html'), 'utf8')
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>\n${readFileSync(join(root, 'src/ui/style.css'), 'utf8')}</style>`)
  .replace(/<script type="module"[^>]*><\/script>/, () => `<script>\n${js}\n</script>`);
mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist/eucsy.html'), html);
console.log(`dist/eucsy.html ${(html.length / 1024).toFixed(0)} KB`);
