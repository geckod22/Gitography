# Action distribution bundle

The root `action.yml` uses GitHub's `node24` runtime and points to the self-contained CommonJS artifact: `action/index.cjs`. The code can be executed without development dependencies or a TypeScript build on the caller's runner.

## Build and commit

After changing code used by the Action:

```sh
npm ci
npm run build:action
npm run check
```

Include `action/index.cjs` in the same commit as the source change. It is the intended versioned distribution artifact, unlike ignored `dist/`, `node_modules/`, and `.cache/`. Do not edit the generated file manually. `action/README.md` repeats these maintainer instructions next to the artifact.

`npm run build` produces both the development bundles under ignored `dist/` and this distributable file. `npm test` rebuilds artifacts before testing. For commit/CI validation, use `npm run check`: its **first** command is `npm run check:action`, which builds the Action in memory and fails if the existing artifact is missing or stale. The check does not modify it. Running the check before normal builds prevents a stale committed file from being silently repaired during CI. The existing CI workflow invokes this same command on Linux Node 24/26 and Windows Node 26.

## Contents and reproducibility

`scripts/action-bundle.mjs` owns the distribution settings: Node 24 target, CommonJS, readable bundled code, inline legal comments, no source map, and a stable generated-file banner without build timestamps. It checks the esbuild graph: inputs must be project TypeScript under `src/core/`, `src/node/`, or `src/action/`, and external runtime imports must be Node built-ins. No third-party runtime dependency or development parser is included. If runtime dependencies are introduced, review those restrictions and license/attribution requirements before changing them.

The exact esbuild version remains pinned in `package.json` and the npm lockfile. `.gitattributes` enforces LF for this artifact so Windows checkout conversion cannot invalidate byte comparison. The generated file is excluded from ESLint; its source is linted, typechecked, bundled, and tested. Runtime behavior does not depend on the repository's `type: module` setting, `NODE_PATH`, or native TypeScript stripping.

The build reads source files rather than credentials, local reports, or environment files. Never inline secrets through build definitions. Gitography uses the [MIT License](../../LICENSE); generating a bundle does not create a release or publish the project.

## Validation

Distribution tests check that metadata points to the artifact, repeated builds match exactly, line endings are LF, no source map is required, and checks detect missing/modified bytes without repairing them. They copy only `index.cjs` into an isolated directory with an ESM caller package, clear module/preload environment overrides, and execute it using offline GitHub fixtures. Both public and private profile cards generate successfully with normal runner outputs. The copy has no source tree, development `dist/`, or installed application dependencies.

Bundle smoke tests invoke `action/index.cjs` rather than the development ESM bundle. They cover runner validation, public generation, failure preservation, and authorized private profile generation.

See [caller workflows](../usage/WORKFLOWS.md) for scheduled/manual generation and [credentials](CREDENTIAL_VERIFICATION.md) for authorization requirements.
