import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const cli = fileURLToPath(new URL('../dist/node/cli.js', import.meta.url));
const action = fileURLToPath(new URL('../action/index.cjs', import.meta.url));

test('the bundled CLI starts and reports the project status', () => {
  const output = execFileSync(process.execPath, [cli, '--help'], { encoding: 'utf8' });
  assert.match(output, /Gitography/);
  assert.match(output, /local SVG generator/);
});

test('the CLI rejects unimplemented options', () => {
  const result = spawnSync(process.execPath, [cli, '--unknown-option'], { encoding: 'utf8' });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Unknown option/);
});

test('the bundled CLI generates optional streak summaries using the existing activity period', () => {
  const directory = mkdtempSync(join(tmpdir(), 'gitography-streaks-'));
  try {
    for (const period of ['last-year', 'all-time']) {
      const output = join(directory, `${period}.svg`);
      execFileSync(process.execPath, [cli, '--demo', '--username=example', '--show=streaks', `--streak_period=${period}`, `--output=${output}`]);
      const svg = readFileSync(output, 'utf8');
      assert.match(svg, /width="580" height="276"/);
      assert.match(svg, /Active days/);
      assert.match(svg, /Longest streak/);
      assert.match(svg, period === 'last-year' ? /not lifetime records/ : /Accessible GitHub profile contribution history/);
    }
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('the bundled CLI accepts animated styles and exports animated and static activity', () => {
  const directory = mkdtempSync(join(tmpdir(), 'gitography-pulse-'));
  try {
    for (const style of ['pulse', 'firefly', 'garden', 'city', 'constellation']) for (const motion of ['animated', 'static']) {
      const output = join(directory, `${style}-${motion}.svg`);
      execFileSync(process.execPath, [cli, '--demo', '--username=example', '--show=activity', `--activity_style=${style}`, `--activity_motion=${motion}`, `--output=${output}`]);
      const svg = readFileSync(output, 'utf8');
      assert.match(svg, new RegExp(`Activity ${style}`));
      assert.equal(svg.includes('<style>'), motion === 'animated');
      const weekly = style === 'garden' || style === 'city';
      if (style === 'constellation') {
        const counts = [...svg.matchAll(/data-star-count="(\d+)"/g)].map(match => Number(match[1]));
        assert.ok(counts.length > 0 && counts.length < 365);
        assert.equal(counts.reduce((sum, value) => sum + value, 0), 1306);
      } else assert.equal([...svg.matchAll(/data-date=/g)].length, weekly ? 0 : 365);
      if (weekly) assert.equal([...svg.matchAll(/data-week-total=/g)].length, 53);
    }
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('the bundled CLI generates static, orbit and fill Donuts', () => {
  const directory = mkdtempSync(join(tmpdir(), 'gitography-language-motion-'));
  try {
    for (const motion of ['static', 'orbit', 'fill']) {
      const output = join(directory, `${motion}.svg`);
      execFileSync(process.execPath, [cli, '--demo', '--username=example', '--show=languages', '--language_layout=donut', `--language_motion=${motion}`, `--output=${output}`]);
      const svg = readFileSync(output, 'utf8');
      assert.match(svg, /width="580" height="402"/);
      assert.equal(svg.includes('<style>'), motion !== 'static');
      assert.match(svg, /TypeScript: 56.0%/);
    }
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('the bundled CLI accepts Fill for bars, compact and pie', () => {
  const directory = mkdtempSync(join(tmpdir(), 'gitography-fill-layouts-'));
  try {
    for (const layout of ['bars', 'compact', 'pie']) {
      const output = join(directory, `${layout}.svg`);
      execFileSync(process.execPath, [cli, '--demo', '--username=example', '--show=languages', `--language_layout=${layout}`, '--language_motion=fill', `--output=${output}`]);
      const svg = readFileSync(output, 'utf8');
      assert.match(svg, /language-fill-/);
      assert.match(svg, /TypeScript: 56.0%/);
      assert.doesNotMatch(svg, /language-fill-number-/);
    }
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('the bundled CLI generates Flow for bars and compact', () => {
  const directory = mkdtempSync(join(tmpdir(), 'gitography-language-flow-'));
  try {
    for (const layout of ['bars', 'compact']) {
      const output = join(directory, `${layout}.svg`);
      execFileSync(process.execPath, [cli, '--demo', '--username=example', '--show=languages', `--language_layout=${layout}`, '--language_motion=flow', `--output=${output}`]);
      const svg = readFileSync(output, 'utf8');
      assert.match(svg, /language-flow-gradient/);
      assert.match(svg, /TypeScript: 56.0%/);
    }
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('the bundled CLI generates static and animated Planetary and Ribbons cards', () => {
  const directory = mkdtempSync(join(tmpdir(), 'gitography-language-worlds-'));
  try {
    for (const layout of ['planetary', 'ribbons']) for (const motion of ['static', 'animated']) {
      const output = join(directory, `${layout}-${motion}.svg`);
      execFileSync(process.execPath, [cli, '--demo', '--username=example', '--show=languages', `--language_layout=${layout}`, `--language_motion=${motion}`, `--output=${output}`]);
      const svg = readFileSync(output, 'utf8');
      assert.match(svg, /width="580" height="500"/);
      assert.match(svg, /TypeScript: 56.0%/);
      assert.equal(svg.includes('<style>'), motion === 'animated');
    }
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('the bundled CLI generates a five-counter overview with optional merged PRs', () => {
  const directory = mkdtempSync(join(tmpdir(), 'gitography-merged-cli-'));
  try {
    const output = join(directory, 'card.svg');
    execFileSync(process.execPath, [cli, '--demo', '--username=example', '--show=stars,commits,prs,merged_prs,issues', `--output=${output}`]);
    const svg = readFileSync(output, 'utf8');
    assert.match(svg, /width="580" height="276"/);
    assert.match(svg, /Merged PRs: 27/);
    assert.match(svg, /By merge date/);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('the Action bundle rejects execution without runner context', () => {
  const result = spawnSync(process.execPath, [action], { encoding: 'utf8', env: { ...process.env, GITHUB_ACTIONS: 'false' } });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /requires a GitHub Actions runner/);
});


test('the bundled CLI writes a sample SVG and preserves previous output on invalid generation', () => {
  const directory = mkdtempSync(join(tmpdir(), 'gitography-overview-'));
  try {
    const output = join(directory, 'card.svg');
    execFileSync(process.execPath, [cli, '--demo', '--username=example', '--theme=github-light', `--output=${output}`]);
    assert.match(readFileSync(output, 'utf8'), /Sample data/);
    writeFileSync(output, 'previous valid output');
    const failed = spawnSync(process.execPath, [cli, '--demo', '--username=example', '--show=stars,unknown', `--output=${output}`]);
    assert.equal(failed.status, 2);
    assert.equal(readFileSync(output, 'utf8'), 'previous valid output');
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('the bundled CLI writes a complete composition and preserves it after a collection failure', () => {
  const directory = mkdtempSync(join(tmpdir(), 'gitography-composition-'));
  try {
    const output = join(directory, 'card.svg');
    execFileSync(process.execPath, [cli, '--demo', '--username=example', '--show=stars,languages,activity', `--output=${output}`]);
    const valid = readFileSync(output, 'utf8');
    assert.match(valid, /Repository languages/);
    assert.match(valid, /Activity calendar/);
    const failed = spawnSync(process.execPath, [cli, '--username=example', '--show=stars,languages,activity', `--output=${output}`], {
      encoding: 'utf8', env: { ...process.env, GITOGRAPHY_TOKEN: '' },
    });
    assert.equal(failed.status, 2);
    assert.match(failed.stderr, /confirmation/);
    assert.equal(readFileSync(output, 'utf8'), valid);
    const mock = join(directory, 'mock-github.mjs');
    writeFileSync(mock, `globalThis.fetch = async url => {
      const path = new URL(url).pathname;
      if (path.endsWith('/languages')) return new Response('{}', {status: 429});
      if (['commits', 'pulls', 'issues'].some(route => path.endsWith('/' + route))) return new Response('[]');
      return new Response(JSON.stringify({full_name: 'example/app', private: false, fork: false, default_branch: 'main', stargazers_count: 1}));
    };`);
    const interrupted = spawnSync(process.execPath, ['--import', pathToFileURL(mock).href, cli,
      '--username=example', '--scope=repositories', '--repositories=example/app',
      '--show=stars,languages,activity', `--output=${output}`,
    ], { encoding: 'utf8' });
    assert.equal(interrupted.status, 2);
    assert.match(interrupted.stderr, /HTTP 429/);
    assert.equal(readFileSync(output, 'utf8'), valid);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('the CLI rejects invalid output before calling GitHub or creating temporary files', () => {
  const directory = mkdtempSync(join(tmpdir(), 'gitography-preflight-'));
  try {
    const marker = join(directory, 'network-called');
    const mock = join(directory, 'mock-network.mjs');
    writeFileSync(mock, `import {writeFileSync} from 'node:fs'; globalThis.fetch = async () => {writeFileSync(${JSON.stringify(marker)}, 'called'); throw new Error('Unexpected request.');};`);
    for (const output of [directory, '   ']) {
      const result = spawnSync(process.execPath, ['--import', pathToFileURL(mock).href, cli,
        '--username=example', '--scope=repositories', '--repositories=example/app', `--output=${output}`,
      ], { encoding: 'utf8' });
      assert.equal(result.status, 2);
      assert.match(result.stderr, /output/);
    }
    assert.equal(existsSync(marker), false);
    assert.deepEqual(readdirSync(directory), ['mock-network.mjs']);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('the bundled Action uses runner inputs and outputs and preserves its SVG after API failure', () => {
  const directory = mkdtempSync(join(tmpdir(), 'gitography-action-bundle-'));
  try {
    const channel = join(directory, 'runner-output');
    const mock = join(directory, 'mock-github.mjs');
    writeFileSync(channel, '');
    writeFileSync(mock, `globalThis.fetch = async (url, init) => {
      if (process.env.GITOGRAPHY_TEST_FAILURE === 'true') throw new Error('synthetic transport-secret');
      const path = new URL(url).pathname;
      if (path === '/user' || path === '/graphql') {
        if (init.headers.get('authorization') !== 'Bearer ghp_fixture') throw new Error('Missing test credential.');
        if (path === '/user') return new Response('{"login":"example"}', {headers:{'x-oauth-scopes':'read:user'}});
        const {variables} = JSON.parse(init.body);
        return new Response(JSON.stringify({data:{user:{contributionsCollection:{startedAt:variables.from,endedAt:variables.to,totalCommitContributions:7,totalPullRequestContributions:0,totalIssueContributions:0}}}}));
      }
      if (init.headers.has('authorization')) throw new Error('Unexpected credentials.');
      if (path.endsWith('/languages')) return new Response('{"TypeScript":10}');
      if (['commits','pulls','issues'].some(route => path.endsWith('/'+route))) return new Response('[]');
      return new Response(JSON.stringify({full_name:'example/app', private:false, fork:false, default_branch:'main', stargazers_count:1}));
    };`);
    const env = { ...process.env, GITHUB_ACTIONS: 'true', GITHUB_WORKSPACE: directory, GITHUB_OUTPUT: channel,
      INPUT_USERNAME: 'example', INPUT_SCOPE: 'repositories', INPUT_REPOSITORIES: 'example/app', INPUT_SHOW: 'stars,languages,activity',
      INPUT_OUTPUT: 'assets/card.svg', INPUT_TOKEN: '', INPUT_INCLUDE_PRIVATE: 'false', GITOGRAPHY_TEST_FAILURE: 'false',
    };
    const args = ['--import', pathToFileURL(mock).href, action];
    const result = spawnSync(process.execPath, args, { encoding: 'utf8', env });
    assert.equal(result.status, 0, result.stderr + result.stdout);
    const valid = readFileSync(join(directory, 'assets/card.svg'), 'utf8');
    assert.match(valid, /Repository languages/);
    assert.match(readFileSync(channel, 'utf8'), /output_path=assets\/card.svg\nchanged=true/);
    writeFileSync(channel, '');
    const failed = spawnSync(process.execPath, args, { encoding: 'utf8', env: { ...env, GITOGRAPHY_TEST_FAILURE: 'true' } });
    assert.equal(failed.status, 1);
    assert.match(failed.stdout, /::error::GitHub data collection failed/);
    assert.ok(!failed.stdout.includes('transport-secret') && !failed.stderr.includes('transport-secret'));
    assert.equal(readFileSync(channel, 'utf8'), '');
    assert.equal(readFileSync(join(directory, 'assets/card.svg'), 'utf8'), valid);
    const privateResult = spawnSync(process.execPath, args, { encoding: 'utf8', env: { ...env,
      INPUT_SCOPE: 'profile', INPUT_REPOSITORIES: '', INPUT_SHOW: 'commits', INPUT_TOKEN: 'ghp_fixture',
      INPUT_INCLUDE_PRIVATE: 'true', INPUT_OUTPUT: 'assets/private.svg',
    } });
    assert.equal(privateResult.status, 0, privateResult.stderr + privateResult.stdout);
    const privateSvg = readFileSync(join(directory, 'assets/private.svg'), 'utf8');
    assert.match(privateSvg, /Private data enabled/);
    assert.ok(!privateSvg.includes('ghp_fixture'));
    assert.match(readFileSync(channel, 'utf8'), /output_path=assets\/private.svg\nchanged=true/);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
