# Gitography agent instructions

## Scope and references

- This repository distributes the GitHub Action and local CLI. Keep deployment services and hosted HTTP adapters out of this project.
- Use docs/development/README.md for public contributor guidance. DEVELOPMENT_PLAN.md and GITOGRAPHY_PROJECT.md are optional local, ignored working references; a public checkout does not require them.
- User guides in docs/usage/ cover only Action setup, inputs, tokens, workflows, metrics, and appearance. Keep implementation details, tests, CLI commands, and internal history out of them.
- Read docs/development/CONFIGURATION.md and docs/development/METRIC_CONTRACT.md before changing configuration, metrics, or cards.
- Read docs/development/ACTION_INTERNALS.md and docs/development/CREDENTIAL_VERIFICATION.md before changing inputs, runner outputs, collection, or authorization.
- Keep README.md and docs/development/README.md consistent with implemented behavior.
- Personal notes and mockups are local working material; do not publish them.

## Language

- All project content, identifiers, comments, fixtures, errors, generated text, commit messages, and pull request titles/descriptions must be in English.
- Conversation with the user may remain in Italian.
- Preserve third-party license text, attribution, upstream files, and externally defined identifiers verbatim. Do not translate proper names or user data.

## Skills

- When installed locally, read .agents/skills/node/SKILL.md for Node, asynchronous operations, errors, tests, and profiling.
- When installed locally, read .agents/skills/typescript-pro/SKILL.md when changing TypeScript contracts or configuration. Prefer simple readable types.
- Preserve locally installed third-party skills, licenses, and .agents/skills/sources.json; they are development tooling, not distributed application code.

## Architecture and validation

- Keep src/core/ independent of Node APIs and adapters. Adapter behavior belongs in src/node/ and src/action/.
- Keep credentials and permission evidence separate from visual configuration. Private collection requires explicit opt-in and adequate verified authorization.
- Never expose credentials in SVGs, errors, logs, examples, or committed files. Preserve output containment, atomic replacement, and last-valid-file behavior.
- Keep exact development dependency versions and package-lock.json. Do not commit node_modules/, dist/, caches, or local secrets.
- Version action/index.cjs with its source changes; regenerate it with npm run build:action. Keep this artifact LF as specified in .gitattributes.
- Use Node 26 for local development and Node 24 as the minimum supported version. Keep Node type definitions on major 24; CI covers Linux 24/26 and Windows 26.
- Run npm run check for source/toolchain changes: bundle freshness, lint, separate core/Node typechecks, builds, and tests. Do not claim remote CI passed without observing it.
- Preserve the MIT LICENSE and package metadata. Third-party dependencies and local skills retain their own licenses.
- Do not publish the repository, create releases, rewrite history, commit, or push without user authorization.
