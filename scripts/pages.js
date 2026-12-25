/**
 * Builds the single-file page and publishes it on GitHub Pages.
 * The site lives on the gh-pages branch as index.html, so the project
 * URL is https://<user>.github.io/<repo>/.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const branch = 'gh-pages';

function run(cmd, args, opts = {}) {
  const result = spawnSync(cmd, args, { cwd: root, encoding: 'utf8', ...opts });
  if (result.status !== 0) {
    const err = (result.stderr || result.stdout || '').trim();
    if (err) console.error(err);
    process.exit(result.status ?? 1);
  }
  return (result.stdout || '').trim();
}

function pagesUrl(remote) {
  const match = remote.match(/github\.com[:/]([^/]+)\/([^/.]+?)(?:\.git)?$/i);
  if (!match) return null;
  return `https://${match[1]}.github.io/${match[2]}/`;
}

run(process.execPath, [join(root, 'scripts/build.js')], { stdio: 'inherit' });

const origin = run('git', ['remote', 'get-url', 'origin']);
const dir = mkdtempSync(join(tmpdir(), 'eucsy-pages-'));

try {
  copyFileSync(join(root, 'dist/eucsy.html'), join(dir, 'index.html'));
  copyFileSync(join(root, 'dist/eucsy.html'), join(dir, 'eucsy.html'));
  writeFileSync(join(dir, '.nojekyll'), '');

  const git = (args) => run('git', args, { cwd: dir, stdio: 'inherit' });
  git(['init', '-b', branch]);
  git(['config', 'core.autocrlf', 'false']);
  git(['add', 'index.html', 'eucsy.html', '.nojekyll']);
  git(['commit', '-m', 'Publish GitHub Pages']);
  git(['remote', 'add', 'origin', origin]);
  git(['push', '--force', 'origin', branch]);
} finally {
  rmSync(dir, { recursive: true, force: true });
}

const url = pagesUrl(origin);
if (url) {
  console.log(`Published: ${url}`);
  console.log(`First time: Settings → Pages → Deploy from a branch → ${branch} / (root).`);
} else {
  console.log(`Published the ${branch} branch to origin.`);
}
