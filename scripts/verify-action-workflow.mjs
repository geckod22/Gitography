import { createHash } from 'node:crypto';
import { access, appendFile, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

const mode = process.argv[2];
const env = process.env;
function requireValue(condition, message) { if (!condition) throw new Error(message); }
const enabled = name => env[name] === 'true';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const artifact = 'artifacts/validation/';

async function main() {
  if (mode === 'preflight') {
    requireValue(!enabled('RUN_PRIVATE') || env.REPOSITORY_PRIVATE === 'true', 'Private repository validation requires the workflow repository to be private.');
    if (enabled('RUN_PROFILES')) {
      requireValue(Boolean(env.PUBLIC_PROFILE_TOKEN?.trim()), 'Configure the GITOGRAPHY_PUBLIC_CLASSIC_TOKEN repository Secret first.');
      if (enabled('RUN_PRIVATE')) requireValue(Boolean(env.PRIVATE_PROFILE_TOKEN?.trim()), 'Configure the GITOGRAPHY_PROFILE_TOKEN repository Secret first.');
    }
    process.stdout.write('Requested validation prerequisites are configured.\n');
    return;
  }
  requireValue(env.GITHUB_WORKSPACE && env.RUNNER_TEMP && /^\d+$/.test(env.GITHUB_RUN_ID ?? ''), 'Runner paths and numeric run ID are required.');
  const workspace = resolve(env.GITHUB_WORKSPACE);
  const baseline = join(workspace, artifact, 'public.svg');
  const record = join(env.RUNNER_TEMP, `gitography-validation-${env.GITHUB_RUN_ID}.json`);
  if (mode === 'snapshot') {
    await writeFile(record, JSON.stringify({ baseline: digest(await readFile(baseline)) }));
    return;
  }
  requireValue(mode === 'verify', 'Select preflight, snapshot, or verify.');
  const saved = JSON.parse(await readFile(record, 'utf8'));
  requireValue(digest(await readFile(baseline)) === saved.baseline, 'A rejected Action step replaced the valid baseline.');
  for (const name of ['OUTSIDE', 'SELECTION', 'DENIED']) {
    requireValue(env[`${name}_OUTCOME`] === 'failure', 'An expected rejection did not fail.');
    requireValue(!env[`${name}_PATH`] && !env[`${name}_CHANGED`], 'A rejected Action step emitted success outputs.');
  }
  let escaped = false;
  try { await access(join(dirname(workspace), `gitography-escape-${env.GITHUB_RUN_ID}.svg`)); escaped = true; }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  requireValue(!escaped, 'The outside-workspace test created an escaped file.');
  const cases = [['PUBLIC', 'public.svg', false]];
  if (enabled('RUN_PRIVATE')) cases.push(['PRIVATE_REPOSITORY', 'private-repository.svg', true]);
  if (enabled('RUN_PROFILES')) cases.push(['PUBLIC_PROFILE', 'public-profile.svg', false]);
  if (enabled('RUN_PRIVATE') && enabled('RUN_PROFILES')) cases.push(['PRIVATE_PROFILE', 'private-profile.svg', true]);
  for (const [name, file, privateMode] of cases) {
    requireValue(env[`${name}_PATH`] === artifact + file && ['true', 'false'].includes(env[`${name}_CHANGED`]), 'A successful Action step returned invalid publication outputs.');
    const svg = await readFile(join(workspace, artifact, file), 'utf8');
    requireValue(svg.startsWith('<svg ') && svg.includes('Activity calendar') && !/<(?:script|foreignObject|image)\b/.test(svg), 'A generated artifact is not a complete expected SVG composition.');
    requireValue(svg.includes('Private data enabled') === privateMode, 'An artifact has the wrong visibility label.');
  }
  const summary = `# Gitography Action validation\n\nVerified ${cases.length} generated card(s), three expected rejections, unchanged baseline, and workspace containment.\n\nPrivate tests: ${enabled('RUN_PRIVATE') ? 'enabled' : 'not requested'}. Profile tests: ${enabled('RUN_PROFILES') ? 'enabled' : 'not requested'}.\n\nNo SVGs were committed or pushed by this workflow.\n`;
  if (env.GITHUB_STEP_SUMMARY) await appendFile(env.GITHUB_STEP_SUMMARY, summary);
  process.stdout.write('Requested Action validation cases passed.\n');
}

try { await main(); }
catch (error) {
  const message = error instanceof Error && !('code' in error) && !error.message.includes('\n') ? error.message : 'Workflow validation failed; inspect the preceding Action steps.';
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
}
