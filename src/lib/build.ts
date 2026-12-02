// Build metadata, resolved once at build time (never shipped as code to the browser).
import { execSync } from 'node:child_process';

function sh(cmd: string) {
  try { return execSync(cmd, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; }
}

const sha = (process.env.GITHUB_SHA || sh('git rev-parse HEAD') || 'dev').slice(0, 7);
const committed = sh('git log -1 --format=%cI') || new Date().toISOString();

export const BUILD = {
  sha,
  committed,
  built: new Date().toISOString(),
  repo: 'https://github.com/vishnuxsharma/site',
};
