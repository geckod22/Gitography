# Distributed Action bundle

`index.cjs` is the generated, self-contained Node 24 CommonJS entry point referenced by the root `action.yml`. Include it in Git with the corresponding source changes. Callers do not need `src/`, development `dist/`, `node_modules/`, a TypeScript loader, or an installation/build step to execute this artifact.

Regenerate from the repository root:

```sh
npm ci
npm run build:action
npm run check
```

`npm run check:action` compares the file against an in-memory build without modifying it. It runs first in `npm run check` so stale or missing artifacts fail before any build can overwrite them. `npm run build` also regenerates this bundle alongside ignored development bundles.

Do not edit `index.cjs` manually. The build uses the pinned esbuild version, stable options, no timestamp, no source map, and LF output. Runtime imports are restricted to Node built-ins; bundled inputs are restricted to project TypeScript sources. Introducing third-party runtime code requires reviewing the build restrictions and license/attribution requirements. Existing development dependencies are not included in this artifact.

This directory provides packaging, not a release tag or publication. Gitography uses the [MIT License](../LICENSE). See [the Action guide](../docs/development/ACTION_INTERNALS.md) and [distribution notes](../docs/development/DISTRIBUTION.md) for status and validation.
