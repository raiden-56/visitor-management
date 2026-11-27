/**
 * Builds the web app for GitHub Pages and publishes it to the `gh-pages` branch.
 *
 *   npm run deploy:pages              build + publish
 *   npm run deploy:pages -- --build   build only (output in dist/)
 *
 * GitHub Pages serves static files only, so the published site has no API.
 * Unless VITE_API_URL points at a hosted GateFlow API, the build is guest-only
 * (VITE_GUEST_ONLY=true): account sign-in is hidden and visitors continue as a guest.
 *
 * The repository is read from the git remote (override with PAGES_REMOTE=<name>),
 * and the site is served from https://<owner>.github.io/<repo>/.
 */
import { execFileSync, execSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, cpSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const clientDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(clientDir, 'dist');
const buildOnly = process.argv.includes('--build');

const git = (args, cwd = clientDir) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();

const remotes = git(['remote']).split(/\r?\n/).filter(Boolean);
const remote = process.env.PAGES_REMOTE ?? (remotes.includes('origin') ? 'origin' : remotes[0]);
if (!remote) throw new Error('No git remote found. Push the project to GitHub first.');
const remoteUrl = git(['remote', 'get-url', remote]);
const match = remoteUrl.match(/github\.com[:/]([^/]+)\/(.+?)(?:\.git)?\/?$/);
if (!match) throw new Error(`Remote "${remote}" is not a GitHub repository: ${remoteUrl}`);
const [, owner, repo] = match;
// A repository named <owner>.github.io is served from the domain root
const basePath = repo.toLowerCase() === `${owner.toLowerCase()}.github.io` ? '/' : `/${repo}/`;
const siteUrl = `https://${owner.toLowerCase()}.github.io${basePath}`;

// No API to sign in to → publish a guest-only build. The app ignores the flag when it has a VITE_API_URL.
const guestOnly = process.env.VITE_GUEST_ONLY ?? (process.env.VITE_API_URL ? 'false' : 'true');

console.log(`\nBuilding for ${siteUrl}${process.env.VITE_API_URL ? ` (API: ${process.env.VITE_API_URL})` : ' (guest-only, no API)'}\n`);
execSync('npm run build', {
  cwd: clientDir,
  stdio: 'inherit',
  env: { ...process.env, VITE_BASE_PATH: basePath, VITE_GUEST_ONLY: guestOnly },
});

// Pages has no rewrite rules: serving the app shell as the 404 page lets deep links
// such as /pass/<token> load the SPA, which then routes to the right screen.
copyFileSync(join(dist, 'index.html'), join(dist, '404.html'));
// Skip Jekyll processing so every built file is published as-is
writeFileSync(join(dist, '.nojekyll'), '');

if (buildOnly) {
  console.log(`\nBuilt ${dist} (not published).`);
  process.exit(0);
}

// Publish from a throwaway repository so the project's own history and working tree are untouched
const sourceCommit = git(['rev-parse', '--short', 'HEAD']);
const work = mkdtempSync(join(tmpdir(), 'gateflow-pages-'));
try {
  cpSync(dist, work, { recursive: true });
  if (!existsSync(join(work, 'index.html'))) throw new Error('Build output is missing index.html');
  git(['init', '--quiet', '--initial-branch=gh-pages'], work);
  git(['config', 'user.name', git(['config', 'user.name'])], work);
  git(['config', 'user.email', git(['config', 'user.email'])], work);
  git(['add', '--all'], work);
  git(['commit', '--quiet', '-m', `Deploy ${sourceCommit} to GitHub Pages`], work);
  execFileSync('git', ['push', '--force', remoteUrl, 'gh-pages'], { cwd: work, stdio: 'inherit' });
} finally {
  rmSync(work, { recursive: true, force: true });
}

console.log(`\nPublished. The site updates within a minute or two:\n  ${siteUrl}\n`);
