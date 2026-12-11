// Generated from src/action/index.ts. Do not edit; run npm run build:action.
"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// src/action/run.ts
var import_node_fs = require("node:fs");
var import_promises2 = require("node:fs/promises");
var import_node_path3 = require("node:path");

// src/core/config.ts
var THEMES = {
  "github-dark": { bg: "0d1117", text: "c9d1d9", accent: "58a6ff", border: "30363d" },
  "github-light": { bg: "ffffff", text: "1f2328", accent: "0969da", border: "d0d7de" }
};
var CONFIG_SCHEMA = {
  username: { description: "GitHub account login", default: null },
  scope: { description: "Metric source", default: "profile", values: ["profile", "repositories"] },
  repositories: { description: "Selected owner/name repositories", default: "", limit: 20 },
  exclude_repos: { description: "Repositories excluded from every metric", default: "", limit: 20 },
  exclude_languages: { description: "Languages excluded from byte totals", default: "", limit: 20 },
  period: { description: "365 UTC dates including partial today", default: "last-year", values: ["last-year"] },
  theme: { description: "Base color palette", default: "github-dark", values: ["github-dark", "github-light"] },
  language_layout: { description: "Language panel layout", default: "bars", values: ["bars", "compact", "donut", "pie", "planetary", "ribbons"] },
  language_motion: { description: "Language panel animation", default: "static", values: ["static", "orbit", "fill", "flow", "animated"] },
  activity_style: { description: "Activity panel appearance", default: "calendar", values: ["calendar", "pulse", "firefly", "garden", "city", "constellation"] },
  activity_motion: { description: "Activity animation mode", default: "animated", values: ["animated", "static"] },
  streak_period: { description: "Streaks panel period", default: "last-year", values: ["last-year", "all-time"] },
  bg: { description: "Background override", default: null },
  text: { description: "Text override", default: null },
  accent: { description: "Accent override", default: null },
  border: { description: "Border override", default: null },
  show: { description: "Visible sections in order", default: "stars,commits,prs,issues", values: ["stars", "commits", "prs", "merged_prs", "reviews", "issues", "languages", "activity", "streaks"] },
  title: { description: "Plain-text custom heading", default: null, limit: 80 }
};
var SUPPORTED_LANGUAGES = ["C", "C++", "C#", "CSS", "Go", "HTML", "Java", "JavaScript", "Jupyter Notebook", "Kotlin", "Lua", "PHP", "Python", "Ruby", "Rust", "Scala", "Shell", "Swift", "TypeScript", "Vue"];
var ConfigurationError = class extends Error {
  option;
  constructor(option, message) {
    super(message);
    this.name = "ConfigurationError";
    this.option = option;
  }
};
function fail(option, message) {
  throw new ConfigurationError(option, message);
}
function login(value) {
  return /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(value) && !value.includes("--");
}
function choice(option, value, values) {
  const match = values.find((item) => item === value);
  return match ?? fail(option, `Unsupported value for ${option}.`);
}
function list(option, value, limit, normalize) {
  if (!value.trim()) return [];
  const entries = value.split(",").map((item) => {
    if (!item.trim()) fail(option, `Empty entries are not allowed in ${option}.`);
    return normalize(item.trim());
  });
  const distinct = [...new Set(entries)];
  if (distinct.length > limit) fail(option, `Too many entries in ${option}.`);
  return distinct;
}
function repo(option, value) {
  const parts = value.split("/");
  if (parts.length !== 2 || !login(parts[0] ?? "") || !/^[\w.-]{1,100}$/.test(parts[1] ?? "") || parts[1] === "." || parts[1] === "..") {
    fail(option, "Use repository names in owner/name format.");
  }
  return value.toLowerCase();
}
function normalizeConfiguration(input) {
  const values = {};
  for (const [key, value] of Object.entries(input)) {
    if (!Object.hasOwn(CONFIG_SCHEMA, key)) fail("configuration", "Unknown or personal-only option in common configuration.");
    if (typeof value !== "string") fail(key, `Expected a string for ${key}.`);
    values[key] = value.trim();
  }
  const username = (values.username ?? "").toLowerCase();
  if (!login(username)) fail("username", "Provide a GitHub login without @ or a URL.");
  const scope = choice("scope", values.scope ?? CONFIG_SCHEMA.scope.default, CONFIG_SCHEMA.scope.values);
  const period = choice("period", values.period ?? CONFIG_SCHEMA.period.default, CONFIG_SCHEMA.period.values);
  const theme = choice("theme", values.theme ?? CONFIG_SCHEMA.theme.default, CONFIG_SCHEMA.theme.values);
  const languageLayout = choice("language_layout", values.language_layout ?? CONFIG_SCHEMA.language_layout.default, CONFIG_SCHEMA.language_layout.values);
  const languageMotion2 = choice("language_motion", values.language_motion ?? CONFIG_SCHEMA.language_motion.default, CONFIG_SCHEMA.language_motion.values);
  if (languageMotion2 === "orbit" && languageLayout !== "donut") fail("language_motion", "Orbit requires language_layout=donut.");
  if (languageMotion2 === "flow" && languageLayout !== "bars" && languageLayout !== "compact") fail("language_motion", "Flow requires language_layout=bars or compact.");
  const worldLayout = languageLayout === "planetary" || languageLayout === "ribbons";
  if (languageMotion2 === "animated" && !worldLayout) fail("language_motion", "Animated language motion requires language_layout=planetary or ribbons.");
  if (languageMotion2 === "fill" && worldLayout) fail("language_motion", "Fill supports language_layout=bars, compact, donut or pie.");
  const activityStyle = choice("activity_style", values.activity_style ?? CONFIG_SCHEMA.activity_style.default, CONFIG_SCHEMA.activity_style.values);
  const activityMotion = choice("activity_motion", values.activity_motion ?? CONFIG_SCHEMA.activity_motion.default, CONFIG_SCHEMA.activity_motion.values);
  const streakPeriod = choice("streak_period", values.streak_period ?? CONFIG_SCHEMA.streak_period.default, CONFIG_SCHEMA.streak_period.values);
  const colors2 = { ...THEMES[theme] };
  for (const key of ["bg", "text", "accent", "border"]) {
    const color = values[key];
    if (color !== void 0) {
      if (!/^[\da-f]{6}$/i.test(color)) fail(key, "Colors require six hexadecimal digits without #.");
      colors2[key] = color.toLowerCase();
    }
  }
  const show = list("show", values.show ?? CONFIG_SCHEMA.show.default, CONFIG_SCHEMA.show.values.length, (item) => choice("show", item, CONFIG_SCHEMA.show.values)).map((item) => choice("show", item, CONFIG_SCHEMA.show.values));
  if (!show.length) fail("show", "Select at least one visible section.");
  if (streakPeriod === "all-time" && (scope !== "profile" || !show.includes("streaks"))) fail("streak_period", "All-time streaks require profile scope and streaks in show.");
  const title = values.title ?? (scope === "profile" ? "GitHub profile" : "Selected repositories");
  if (!title || [...title].length > CONFIG_SCHEMA.title.limit || [...title].some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)) fail("title", "Use a plain-text title of 1\u201380 characters without control characters.");
  const excludeLanguages = list("exclude_languages", values.exclude_languages ?? "", 20, (item) => SUPPORTED_LANGUAGES.find((name) => name.toLowerCase() === item.toLowerCase()) ?? fail("exclude_languages", "Unsupported language exclusion name."));
  const shared = { username, period, timezone: "UTC", theme, languageLayout, languageMotion: languageMotion2, activityStyle, activityMotion, streakPeriod, colors: colors2, show, title, excludeLanguages };
  if (scope === "profile") {
    if (Object.hasOwn(values, "repositories") || Object.hasOwn(values, "exclude_repos")) fail("scope", "Repository selection and exclusions require scope=repositories.");
    return { ...shared, scope, repositories: [], excludeRepos: [], effectiveRepositories: [] };
  }
  const repositories = list("repositories", values.repositories ?? "", 20, (item) => repo("repositories", item));
  if (!repositories.length) fail("repositories", "Repository scope requires an explicit selection.");
  const excludeRepos = list("exclude_repos", values.exclude_repos ?? "", 20, (item) => repo("exclude_repos", item));
  if (excludeRepos.some((name) => !repositories.includes(name))) fail("exclude_repos", "Every excluded repository must belong to the selection.");
  const effectiveRepositories = repositories.filter((name) => !excludeRepos.includes(name));
  if (!effectiveRepositories.length) fail("exclude_repos", "Exclusions cannot remove the entire selection.");
  return { ...shared, scope, repositories, excludeRepos, effectiveRepositories };
}
function configurationFromActionInputs(inputs) {
  return normalizeConfiguration(inputs);
}

// src/core/access.ts
var AccessPolicyError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "AccessPolicyError";
  }
};
function collectionAccessPolicy(config, context) {
  if (typeof context.includePrivate !== "boolean" || context.environment !== "personal") {
    throw new AccessPolicyError("Invalid collection access context.");
  }
  const evidence = context.evidence;
  const profileActivity = config.scope === "profile" && config.show.some((section) => ["commits", "prs", "merged_prs", "reviews", "issues", "activity", "streaks"].includes(section));
  if (!context.includePrivate) {
    if (evidence && !evidence.publicOnly) throw new AccessPolicyError("Public collection requires a credential verified to have no private access.");
    if (profileActivity && !evidence?.publicProfile) throw new AccessPolicyError("Public profile activity access has not been verified.");
    return Object.freeze({ scope: config.scope, visibility: "public", cache: "public", anonymousProfileCounts: config.scope === "profile" });
  }
  if (!evidence || evidence.publicOnly) throw new AccessPolicyError("Private collection requires an authorized credential.");
  if (config.scope === "profile") {
    if (profileActivity && !evidence.privateProfile) throw new AccessPolicyError("Private profile aggregate access has not been verified.");
    if (config.show.includes("merged_prs") && !evidence.privateMergedPullRequests) throw new AccessPolicyError("Private profile merged pull request access has not been verified.");
    if (config.show.some((section) => ["stars", "languages"].includes(section)) && !evidence.privateOwnedRepositories) {
      throw new AccessPolicyError("Private owned-repository coverage has not been verified.");
    }
  } else {
    const allowed = new Set(evidence.verifiedRepositories.map((name) => name.toLowerCase()));
    if (config.effectiveRepositories.some((name) => !allowed.has(name))) {
      throw new AccessPolicyError("Access to every effective selected repository must be verified for private collection.");
    }
  }
  return Object.freeze({ scope: config.scope, visibility: "private-authorized", cache: "isolated-personal", anonymousProfileCounts: config.scope === "profile" });
}
var GitHubCredential = class {
  #token;
  constructor(token) {
    if (!token || token.trim() !== token || /\s/.test(token)) throw new AccessPolicyError("Invalid credential format.");
    this.#token = token;
    Object.freeze(this);
  }
  headersFor(url) {
    const target = new URL(url);
    if (target.origin !== "https://api.github.com" || target.username || target.password) {
      throw new AccessPolicyError("Credentials may only be attached to the GitHub API origin.");
    }
    return new Headers({ authorization: `Bearer ${this.#token}` });
  }
  toJSON() {
    return "[redacted GitHub credential]";
  }
  toString() {
    return "[redacted GitHub credential]";
  }
};
function personalInputOptions(inputs) {
  const common = Object.fromEntries(Object.entries(inputs).filter(([key]) => !["token", "include_private", "output"].includes(key)));
  const flag = inputs.include_private;
  if (flag !== void 0 && flag !== "true" && flag !== "false") throw new AccessPolicyError("include_private must be explicitly true or false.");
  const token = inputs.token;
  if (token !== void 0 && typeof token !== "string") throw new AccessPolicyError("Invalid credential input.");
  const output = inputs.output ?? "assets/gitography.svg";
  if (typeof output !== "string" || !output.trim() || [...output].some((character) => character.charCodeAt(0) < 32)) throw new AccessPolicyError("Invalid output path.");
  return { common, includePrivate: flag === "true", output, credential: token ? new GitHubCredential(token) : null };
}

// src/action/inputs.ts
function readActionInputs(environment) {
  const common = {};
  for (const key of Object.keys(CONFIG_SCHEMA)) {
    const value = environment[`INPUT_${key.toUpperCase()}`]?.trim();
    if (value) common[key] = value;
  }
  const personal = personalInputOptions({
    ...common,
    token: environment.INPUT_TOKEN?.trim() ?? "",
    include_private: environment.INPUT_INCLUDE_PRIVATE?.trim() || "false",
    output: environment.INPUT_OUTPUT?.trim() || "assets/gitography.svg"
  });
  return { config: configurationFromActionInputs(personal.common), includePrivate: personal.includePrivate, output: personal.output, credential: personal.credential };
}

// src/node/output.ts
var fs = __toESM(require("node:fs/promises"), 1);
var import_node_path = require("node:path");
var import_node_crypto = require("node:crypto");
var failures = {
  path: "Provide a valid output file path.",
  inspect: "Could not inspect the output destination.",
  type: "The output destination must be a regular file or a new file, not a directory or symbolic link.",
  directory: "Could not create the output directory.",
  open: "Could not create a temporary output file.",
  write: "Could not write the complete temporary output file.",
  sync: "Could not flush the temporary output file.",
  close: "Could not close the temporary output file.",
  replace: "Could not replace the output file."
};
var OutputError = class extends Error {
  code;
  constructor(code, cleanupFailed = false) {
    super(`${failures[code]} Previous output was not replaced.${cleanupFailed ? " Temporary-file cleanup also failed." : ""}`);
    this.name = "OutputError";
    this.code = code;
  }
};
function missing(error) {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}
function resolveOutputPath(input) {
  if (typeof input !== "string" || !input.trim() || [...input].some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127) || input.endsWith(import_node_path.sep) || process.platform === "win32" && input.endsWith("/")) throw new OutputError("path");
  const target = (0, import_node_path.resolve)(input);
  if (target === (0, import_node_path.dirname)(target) || [".", ".."].includes((0, import_node_path.basename)(input))) throw new OutputError("path");
  if (process.platform === "win32") {
    const components = (0, import_node_path.relative)((0, import_node_path.parse)(target).root, target).split(/[\\/]/);
    if (/^\\\\[?.]\\/.test(input) || components.some((part) => /[<>:"|?*]/.test(part) || /[. ]$/.test(part) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part))) throw new OutputError("path");
  }
  return target;
}
async function checkOutputTarget(target, filesystem = fs) {
  let metadata;
  try {
    metadata = await filesystem.lstat(target);
  } catch (error) {
    if (!missing(error)) throw new OutputError("inspect");
    let parent = (0, import_node_path.dirname)(target);
    for (; ; ) {
      try {
        if (!(await filesystem.stat(parent)).isDirectory()) throw new OutputError("inspect");
        return;
      } catch (parentError) {
        if (!missing(parentError) || parent === (0, import_node_path.dirname)(parent)) throw new OutputError("inspect");
        parent = (0, import_node_path.dirname)(parent);
      }
    }
  }
  if (!metadata.isFile()) throw new OutputError("type");
}
async function writeSvgAtomically(target, svg, filesystem = fs, guard) {
  await guard?.();
  await checkOutputTarget(target, filesystem);
  const temporary = (0, import_node_path.join)((0, import_node_path.dirname)(target), `.gitography-${(0, import_node_crypto.randomUUID)()}.tmp`);
  let handle;
  let owned = false;
  let stage = "directory";
  let failure;
  let cleanupFailed = false;
  try {
    await filesystem.mkdir((0, import_node_path.dirname)(target), { recursive: true });
    await guard?.();
    stage = "open";
    handle = await filesystem.open(temporary, "wx", 384);
    owned = true;
    stage = "write";
    await handle.writeFile(svg, "utf8");
    stage = "sync";
    await handle.sync();
    stage = "close";
    await handle.close();
    handle = void 0;
    stage = "inspect";
    await guard?.();
    await checkOutputTarget(target, filesystem);
    stage = "replace";
    await filesystem.rename(temporary, target);
    owned = false;
  } catch (error) {
    failure = error instanceof OutputError ? error.code : stage;
  } finally {
    if (handle) {
      try {
        await handle.close();
      } catch {
        cleanupFailed = true;
      }
    }
    if (owned) {
      try {
        await guard?.();
        await filesystem.unlink(temporary);
      } catch (error) {
        if (!missing(error)) cleanupFailed = true;
      }
    }
  }
  if (failure) throw new OutputError(failure, cleanupFailed);
}

// src/action/errors.ts
var ActionError = class extends Error {
};
function actionErrorMessage(error) {
  return error instanceof ActionError || error instanceof ConfigurationError || error instanceof AccessPolicyError || error instanceof OutputError ? error.message : "Gitography Action failed. No success outputs were confirmed.";
}
function escapeCommandData(value) {
  return value.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");
}

// src/action/workspace.ts
var import_promises = require("node:fs/promises");
var import_node_path2 = require("node:path");
async function resolveWorkspaceOutput(workspaceInput, output) {
  if (!workspaceInput || !(0, import_node_path2.isAbsolute)(workspaceInput)) throw new ActionError("GITHUB_WORKSPACE must identify an existing absolute workspace directory.");
  let workspace;
  try {
    workspace = await (0, import_promises.realpath)(workspaceInput);
    if (!(await (0, import_promises.stat)(workspace)).isDirectory()) throw new Error();
  } catch {
    throw new ActionError("GITHUB_WORKSPACE is unavailable or is not a directory.");
  }
  const portable = output.replaceAll("\\", "/");
  if ((0, import_node_path2.isAbsolute)(portable) || import_node_path2.win32.isAbsolute(output) || /^[a-z]:/i.test(output) || portable.split("/").includes("..") || portable.endsWith("/") || [".", ".."].includes(portable.split("/").at(-1) ?? "")) {
    throw new ActionError("Action output must be a relative file path inside the workspace without parent traversal.");
  }
  resolveOutputPath(portable);
  const target = resolveOutputPath((0, import_node_path2.join)(workspace, portable));
  const outputPath = (0, import_node_path2.relative)(workspace, target).split(import_node_path2.sep).join("/");
  if (!outputPath || outputPath.startsWith("../") || (0, import_node_path2.isAbsolute)(outputPath)) throw new ActionError("Action output must remain inside the workspace.");
  const result = { workspace, target, outputPath };
  await checkWorkspaceOutput(result);
  return result;
}
async function checkWorkspaceOutput(output) {
  try {
    const root = await (0, import_promises.lstat)(output.workspace);
    if (!root.isDirectory() || root.isSymbolicLink()) throw new Error();
  } catch {
    throw new ActionError("The workspace directory changed or is unavailable.");
  }
  let current = output.workspace;
  const components = output.outputPath.split("/");
  for (const [index, component] of components.entries()) {
    current = (0, import_node_path2.join)(current, component);
    try {
      const metadata = await (0, import_promises.lstat)(current);
      const last = index === components.length - 1;
      if (metadata.isSymbolicLink() || (last ? !metadata.isFile() : !metadata.isDirectory())) {
        throw new ActionError("Action output cannot use symbolic links, junctions, or nonregular destinations.");
      }
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === "ENOENT") return;
      if (error instanceof ActionError) throw error;
      throw new ActionError("Could not verify workspace output containment.");
    }
  }
}

// src/core/github-client.ts
var API_ORIGIN = "https://api.github.com";
var API_VERSION = "2026-03-10";
var GitHubHttpError = class extends Error {
  status;
  constructor(status) {
    super(`GitHub returned HTTP ${status}; no complete result is available.`);
    this.name = "GitHubHttpError";
    this.status = status;
  }
};
function object(value) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("Unexpected GitHub response shape.");
  }
  return value;
}
function count(value) {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new Error("Unexpected GitHub count.");
  }
  return value;
}
function headerCount(headers, key) {
  const value = headers.get(key);
  if (value === null || !/^\d+$/.test(value)) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : null;
}
function normalizeGitHubUsername(value) {
  const username = value.trim();
  if (!/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(username)) {
    throw new Error("Invalid GitHub username. Enter only the account name (for example, geckod22), without @ or a URL.");
  }
  return username;
}
function validateOptions(options) {
  if (normalizeGitHubUsername(options.username) !== options.username) {
    throw new Error("GitHub username must not contain surrounding whitespace.");
  }
  if (!Number.isInteger(options.timeoutMs ?? 2e4) || (options.timeoutMs ?? 2e4) < 1 || (options.timeoutMs ?? 2e4) > 2e4) {
    throw new Error("GitHub timeout must be an integer between 1 and 20000 milliseconds.");
  }
  if (options.token && /[^\x21-\x7e]/.test(options.token)) throw new Error("Invalid GitHub credential format.");
  for (const [value, max] of [
    [options.perPage ?? 100, 100],
    [options.maxPages ?? 10, 100],
    [options.maxLanguageRequests ?? 10, 100]
  ]) {
    if (value === void 0 || max === void 0 || !Number.isInteger(value) || value < 1 || value > max) {
      throw new Error("GitHub request limits must be positive integers within the documented bounds.");
    }
  }
}
function createClient(options) {
  validateOptions(options);
  const measurements = [];
  let requestCount = 0;
  return {
    measurements,
    get requestCount() {
      return requestCount;
    },
    async request(url, body) {
      const target = new URL(url);
      if (target.origin !== API_ORIGIN || target.username || target.password || target.hash) throw new Error("Refusing an unsafe GitHub API URL.");
      const started = performance.now();
      const headers = new Headers({
        accept: "application/vnd.github+json",
        "user-agent": "gitography",
        "x-github-api-version": API_VERSION
      });
      if (options.token) headers.set("authorization", `Bearer ${options.token}`);
      if (body !== void 0) headers.set("content-type", "application/json");
      let response;
      requestCount++;
      try {
        response = await (options.transport ?? fetch)(url, {
          method: body === void 0 ? "GET" : "POST",
          headers,
          ...body === void 0 ? {} : { body: JSON.stringify(body) },
          // Keep redirects manual; non-2xx responses are rejected below.
          redirect: "manual",
          signal: AbortSignal.timeout(options.timeoutMs ?? 2e4)
        });
      } catch {
        throw new Error("GitHub request failed or timed out; check network access and trusted certificates.");
      }
      const reset = headerCount(response.headers, "x-ratelimit-reset");
      measurements.push({
        resource: response.headers.get("x-ratelimit-resource") ?? "unknown",
        status: response.status,
        durationMs: Math.round(performance.now() - started),
        limit: headerCount(response.headers, "x-ratelimit-limit"),
        remaining: headerCount(response.headers, "x-ratelimit-remaining"),
        used: headerCount(response.headers, "x-ratelimit-used"),
        resetAt: reset === null || reset > 864e10 ? null : new Date(reset * 1e3).toISOString(),
        retryAfter: response.headers.get("retry-after")
      });
      if (!response.ok) throw new GitHubHttpError(response.status);
      let value;
      try {
        value = await response.json();
      } catch {
        throw new Error("GitHub returned invalid JSON.");
      }
      const link = response.headers.get("link") ?? "";
      const nextLinks = [...link.matchAll(/<([^>]+)>\s*;\s*rel="([^"]+)"/g)].filter((match) => match[2]?.split(/\s+/).includes("next"));
      if (nextLinks.length > 1 || /\bnext\b/.test(link) && !nextLinks.length) throw new Error("Invalid GitHub pagination header.");
      const next = nextLinks[0]?.[1] ?? null;
      return { value, next, oauthScopes: response.headers.get("x-oauth-scopes") };
    }
  };
}

// src/core/results.ts
var COLLECTION_ISSUES = {
  "not-requested": "This metric was not requested.",
  "permission-denied": "The credential cannot access all required data.",
  "rate-limited": "The upstream API quota or rate limit was reached.",
  timeout: "Data collection timed out.",
  "upstream-error": "The upstream API failed.",
  "invalid-response": "The upstream response could not be validated.",
  "pagination-limit": "Data collection stopped before every page was retrieved.",
  "coverage-unknown": "Complete data coverage could not be established.",
  "unsupported-metric": "This metric is not available in the selected mode."
};
function createActivityPeriod(now) {
  const to = now.toISOString();
  const endDay = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const first = new Date(endDay - 364 * 864e5);
  let year = first.getUTCFullYear();
  let month = first.getUTCMonth() + 1;
  let day = first.getUTCDate();
  const dates = [];
  while (dates.length < 365) {
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const lastDay = month === 2 ? leap ? 29 : 28 : [4, 6, 9, 11].includes(month) ? 30 : 31;
    const isoYear = year >= 0 && year <= 9999 ? String(year).padStart(4, "0") : (year < 0 ? "-" : "+") + String(Math.abs(year)).padStart(6, "0");
    const prefix = `${isoYear}-${String(month).padStart(2, "0")}-`;
    for (; day <= lastDay && dates.length < 365; day++) dates.push((prefix + String(day).padStart(2, "0")).slice(0, 10));
    day = 1;
    if (++month === 13) {
      month = 1;
      year++;
    }
  }
  return { id: "last-year", timezone: "UTC", from: `${dates[0]}T00:00:00.000Z`, to, dates, todayPartial: true };
}
function timestamp(value) {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) throw new Error("Invalid result timestamp.");
  return new Date(value).toISOString();
}
function nonnegative(value) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error("Metric counts must be nonnegative safe integers.");
  return value;
}
function issues(codes, partial) {
  if (!codes.length || codes.some((code) => !Object.hasOwn(COLLECTION_ISSUES, code) || partial && code === "not-requested")) {
    throw new Error("Invalid collection issue codes.");
  }
  return [...new Set(codes)];
}
function unavailableMetric(codes) {
  return { status: "unavailable", value: null, issues: issues(codes, false), provenance: null };
}
function measuredMetric(value, provenance, incomplete) {
  if (!["rest", "graphql"].includes(provenance.source)) throw new Error("Invalid metric source.");
  const origin = { source: provenance.source, observedAt: timestamp(provenance.observedAt) };
  return incomplete === void 0 ? { status: "complete", value, issues: [], provenance: origin } : { status: "partial", value, issues: issues(incomplete, true), provenance: origin };
}
function countValue(value) {
  return nonnegative(value);
}
function calendarValue(period, counts) {
  const keys = Object.keys(counts);
  const dates = new Set(period.dates);
  if (period.dates.length !== 365 || dates.size !== 365 || keys.length !== 365 || keys.some((date) => !dates.has(date))) {
    throw new Error("A calendar must cover exactly the 365 period dates.");
  }
  const days = period.dates.map((date) => ({ date, count: nonnegative(counts[date] ?? NaN) }));
  const total = days.reduce((sum, day) => nonnegative(sum + day.count), 0);
  return { days, total };
}
function createDataSnapshot(config, policy, now, metrics, period = createActivityPeriod(now)) {
  if (config.scope !== policy.scope || policy.visibility === "private-authorized" && policy.cache !== "isolated-personal" || policy.visibility === "public" && policy.cache !== "public") throw new Error("Snapshot access policy mismatch.");
  if (!Number.isFinite(Date.parse(period.to)) || Date.parse(period.to) > now.getTime()) throw new Error("Snapshot period is later than collection.");
  const requested = config.show.map((section) => section === "streaks" ? config.streakPeriod === "all-time" ? metrics.activityHistory ?? unavailableMetric(["not-requested"]) : metrics.activity : metrics[section] ?? unavailableMetric(["not-requested"]));
  for (const metric of Object.values(metrics)) {
    if (metric.provenance && Date.parse(metric.provenance.observedAt) > now.getTime()) throw new Error("Metric observation is later than snapshot collection.");
  }
  const anyValue = requested.some((metric) => metric.status !== "unavailable");
  const complete = requested.every((metric) => metric.status === "complete");
  return {
    schemaVersion: 1,
    username: config.username,
    scope: config.scope,
    activityDefinition: config.scope === "profile" ? "github-profile-contributions" : "selected-repository-activity",
    visibility: policy.visibility,
    cache: policy.cache,
    collectedAt: now.toISOString(),
    period,
    selectedRepositoryCount: config.scope === "repositories" ? config.effectiveRepositories.length : null,
    status: complete ? "complete" : anyValue ? "partial" : "unavailable",
    metrics
  };
}

// src/core/languages.ts
function aggregateLanguages(repositories, excluded = []) {
  const blocked = new Set(excluded.map((name) => name.toLowerCase()));
  const totals = /* @__PURE__ */ new Map();
  for (const languages of repositories) for (const item of languages) {
    if (!item.name.trim() || [...item.name].some((char) => char.charCodeAt(0) < 32)) throw new Error("Invalid language name.");
    const bytes = countValue(item.bytes);
    const key = item.name.toLowerCase();
    if (blocked.has(key) || bytes === 0) continue;
    const previous = totals.get(key);
    totals.set(key, { name: previous?.name ?? item.name, bytes: countValue((previous?.bytes ?? 0) + bytes) });
  }
  return [...totals.values()].sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name, "en"));
}
function languageShares(languages) {
  const sorted = aggregateLanguages([languages]);
  const total = sorted.reduce((sum, item) => countValue(sum + item.bytes), 0);
  if (!total) return [];
  const display = sorted.length > 6 ? [...sorted.slice(0, 5), { name: "Other", bytes: sorted.slice(5).reduce((sum, item) => countValue(sum + item.bytes), 0) }] : sorted;
  const units = display.map((item) => item.bytes / total * 1e3);
  const rounded2 = units.map(Math.floor);
  const remainder = 1e3 - rounded2.reduce((sum, value) => sum + value, 0);
  const order = units.map((value, index) => ({ index, fraction: value - Math.floor(value) })).sort((a, b) => b.fraction - a.fraction || a.index - b.index);
  for (const item of order.slice(0, remainder)) rounded2[item.index] = (rounded2[item.index] ?? 0) + 1;
  return display.map((item, index) => ({ ...item, percentage: (rounded2[index] ?? 0) / 10 }));
}

// src/core/profile-response.ts
function profileCollection(value, period) {
  const envelope = object(value);
  if ("errors" in envelope) throw new Error("Profile query failed; partial data was rejected.");
  const collection = object(object(object(envelope.data).user).contributionsCollection);
  if (typeof collection.startedAt !== "string" || typeof collection.endedAt !== "string" || Date.parse(collection.startedAt) !== Date.parse(period.from) || Math.floor(Date.parse(collection.endedAt) / 1e3) !== Math.floor(Date.parse(period.to) / 1e3)) throw new Error("Profile period mismatch.");
  return collection;
}
function profileCalendar(collection, period) {
  const calendar = object(collection.contributionCalendar);
  if (!Array.isArray(calendar.weeks)) throw new Error("Invalid calendar weeks.");
  const counts = {};
  const dates = new Set(period.dates);
  for (const raw of calendar.weeks) {
    const days = object(raw).contributionDays;
    if (!Array.isArray(days)) throw new Error("Invalid calendar days.");
    for (const rawDay of days) {
      const day = object(rawDay);
      if (typeof day.date !== "string" || !dates.has(day.date) || Object.hasOwn(counts, day.date)) throw new Error("Missing, duplicate, or invalid calendar date.");
      counts[day.date] = count(day.contributionCount);
    }
  }
  const result = calendarValue(period, counts);
  if (result.total !== count(calendar.totalContributions)) throw new Error("Inconsistent profile calendar.");
  return result;
}

// src/core/repository-activity.ts
async function collectRepositoryActivity(options) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(options.repository)) throw new Error("Use owner/repository.");
  const kinds = new Set(options.kinds ?? ["commits", "pullRequests", "issues"]);
  if (!kinds.size || [...kinds].some((kind) => !["commits", "pullRequests", "issues"].includes(kind))) throw new Error("Invalid activity selection.");
  const base = { semantics: "selected-repository-activity-not-profile-contributions" };
  const empty = { commits: 0, pullRequests: 0, issues: 0 };
  const days = Object.fromEntries(options.window.dates.map((day) => [day, 0]));
  if (options.excludeRepositories.some((name) => name.toLowerCase() === options.repository.toLowerCase())) {
    return { ...base, status: "complete", reason: null, excluded: true, counts: empty, calendar: days, requestCount: 0 };
  }
  const client = createClient(options);
  const root = `${API_ORIGIN}/repos/${options.repository.split("/").map(encodeURIComponent).join("/")}`;
  const counts = { ...empty };
  const seen = /* @__PURE__ */ new Set();
  let partial = false;
  const from = Date.parse(options.window.from);
  const to = Date.parse(options.window.to);
  if (!Number.isFinite(from) || !Number.isFinite(to) || from > to) throw new Error("Invalid activity interval.");
  const add = (kind, id, time2) => {
    const validId = kind === "commits" ? typeof id === "string" && id.trim().length > 0 : typeof id === "number" && Number.isSafeInteger(id) && id > 0;
    if (!validId || typeof time2 !== "string") throw new Error("Malformed activity record.");
    const instant2 = Date.parse(time2);
    if (!Number.isFinite(instant2)) throw new Error("Malformed activity timestamp.");
    if (instant2 < from || instant2 > to) return;
    const key = `${kind}:${id}`;
    if (seen.has(key)) return;
    seen.add(key);
    const day = new Date(instant2).toISOString().slice(0, 10);
    if (!Object.hasOwn(days, day)) throw new Error("Activity falls outside the calendar.");
    counts[kind] = countValue(counts[kind] + 1);
    days[day] = countValue((days[day] ?? 0) + 1);
  };
  const authoredByUser = (value) => {
    if (value === null) return false;
    const login2 = object(value).login;
    if (typeof login2 !== "string") throw new Error("Malformed activity author.");
    return login2.toLowerCase() === options.username.toLowerCase();
  };
  const collect = async (route, parameters) => {
    const initial = new URL(`${root}/${route}`);
    for (const [key, value] of Object.entries(parameters)) initial.searchParams.set(key, value);
    initial.searchParams.set("per_page", String(options.perPage ?? 100));
    let next = initial.href;
    const visited = /* @__PURE__ */ new Set();
    while (next && visited.size < (options.maxPages ?? 10)) {
      const link = new URL(next);
      const page = link.searchParams.get("page") ?? "1";
      if (link.origin !== API_ORIGIN || link.username || link.password || link.hash || link.searchParams.getAll("page").length > 1 || link.pathname !== initial.pathname && !new RegExp(`^/repositories/\\d+/${route}$`).test(link.pathname) || !/^[1-9]\d*$/.test(page) || Number(page) !== visited.size + 1) throw new Error("Unsafe activity pagination.");
      visited.add(page);
      const url = new URL(initial);
      url.searchParams.set("page", page);
      const result = await client.request(url.href);
      if (!Array.isArray(result.value)) throw new Error("Malformed activity list.");
      for (const raw of result.value) {
        const item = object(raw);
        if (route === "commits") {
          if (authoredByUser(item.author)) add("commits", item.sha, object(object(item.commit).committer).date);
        } else if (authoredByUser(item.user)) {
          if (route === "issues" && "pull_request" in item) continue;
          add(route === "pulls" ? "pullRequests" : "issues", item.number, item.created_at);
        }
      }
      next = result.next;
    }
    if (next) partial = true;
  };
  try {
    const metadata = object((await client.request(root)).value);
    if (typeof metadata.private !== "boolean" || kinds.has("commits") && (typeof metadata.default_branch !== "string" || !metadata.default_branch) || typeof metadata.full_name !== "string" || metadata.full_name.toLowerCase() !== options.repository.toLowerCase()) {
      throw new Error("Repository metadata did not match the selected repository.");
    }
    if (metadata.private && (!options.includePrivate || !options.token)) {
      throw new Error("Private activity requires an explicit opt-in and an authorized token.");
    }
    if (kinds.has("commits")) await collect("commits", { sha: String(metadata.default_branch), author: options.username, since: options.window.from, until: options.window.to });
    if (kinds.has("pullRequests")) await collect("pulls", { state: "all", sort: "created", direction: "desc" });
    if (kinds.has("issues")) await collect("issues", { state: "all", sort: "created", direction: "desc", creator: options.username });
    return {
      ...base,
      status: partial ? "partial" : "complete",
      reason: partial ? "Activity page cap reached; exact totals are unavailable." : null,
      excluded: false,
      counts: partial ? null : counts,
      calendar: partial || kinds.size !== 3 ? null : days,
      requestCount: client.requestCount
    };
  } catch (error) {
    return { ...base, status: "error", reason: error instanceof Error ? error.message : "Repository activity failed.", excluded: false, counts: null, calendar: null, requestCount: client.requestCount };
  }
}

// src/core/merged-prs.ts
var QUERY = `query MergedPullRequests($login: String!, $after: String) {
 user(login: $login) { login pullRequests(first: 100, after: $after, states: MERGED, orderBy: {field: UPDATED_AT, direction: DESC}) {
  totalCount pageInfo { hasNextPage endCursor }
  nodes { id number createdAt updatedAt mergedAt author { login } repository { nameWithOwner isPrivate } }
 } }
}`;
function instant(value) {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) throw new Error("Invalid merged pull request timestamp.");
  return Date.parse(value);
}
function repositoryName(value) {
  if (typeof value !== "string" || !/^[\w.-]+\/[\w.-]{1,100}$/.test(value) || [".", ".."].includes(value.split("/")[1] ?? "")) throw new Error("Invalid merged pull request repository.");
  return value.toLowerCase();
}
function authoredBy(value, username) {
  if (value === null) return false;
  const login2 = object(value).login;
  if (typeof login2 !== "string" || !login2) throw new Error("Invalid merged pull request author.");
  return login2.toLowerCase() === username;
}
async function collectMergedPullRequests(config, period, options) {
  const from = instant(period.from), to = instant(period.to);
  if (from > to || typeof options.includePrivate !== "boolean" || options.username !== config.username || options.includePrivate && !options.token) throw new Error("Invalid merged pull request collection context.");
  if (config.scope === "profile" && !options.token) throw new Error("Merged profile pull requests require a verified credential.");
  const { token, ...clientOptions } = options;
  const client = createClient({ ...clientOptions, ...token && (config.scope === "profile" || options.includePrivate) ? { token } : {} });
  let total = 0;
  const seen = /* @__PURE__ */ new Set();
  const seenIds = /* @__PURE__ */ new Set();
  const maxPages = options.maxPages ?? 10;
  if (config.scope === "profile") {
    let cursor = null;
    const cursors = /* @__PURE__ */ new Set();
    let previousUpdated = Infinity;
    let expectedTotal;
    for (let page = 0; page < maxPages; page++) {
      const envelope = object((await client.request(`${API_ORIGIN}/graphql`, { query: QUERY, variables: { login: config.username, after: cursor } })).value);
      if ("errors" in envelope) throw new Error("Merged pull request query was incomplete.");
      const user = object(object(envelope.data).user);
      if (typeof user.login !== "string" || user.login.toLowerCase() !== config.username) throw new Error("Merged pull request profile identity mismatch.");
      const connection = object(user.pullRequests);
      const countTotal = count(connection.totalCount);
      if (expectedTotal !== void 0 && expectedTotal !== countTotal) throw new Error("Merged pull request collection changed during pagination.");
      expectedTotal = countTotal;
      if (!Array.isArray(connection.nodes) || connection.nodes.length > 100) throw new Error("Invalid merged pull request page.");
      const info = object(connection.pageInfo);
      if (typeof info.hasNextPage !== "boolean") throw new Error("Invalid merged pull request pagination.");
      let beforeWindow = false;
      for (const raw of connection.nodes) {
        const node = object(raw);
        const repository2 = object(node.repository);
        const name = repositoryName(repository2.nameWithOwner);
        if (typeof repository2.isPrivate !== "boolean" || repository2.isPrivate && !options.includePrivate) throw new Error("Unexpected merged pull request visibility.");
        if (repository2.isPrivate && config.title.toLowerCase().includes(name)) throw new Error("Custom titles must not contain private repository identities.");
        if (!authoredBy(node.author, config.username) || typeof node.id !== "string" || !node.id || count(node.number) < 1) throw new Error("Merged pull request identity mismatch.");
        const key = `${name}:${node.number}`;
        if (seen.has(key) || seenIds.has(node.id)) throw new Error("Duplicate merged pull request during pagination.");
        seen.add(key);
        seenIds.add(node.id);
        const created = instant(node.createdAt), updated = instant(node.updatedAt), merged = instant(node.mergedAt);
        if (created > merged || merged > updated || updated > previousUpdated) throw new Error("Invalid merged pull request chronology.");
        previousUpdated = updated;
        if (updated < from) beforeWindow = true;
        if (merged >= from && merged <= to) total = countValue(total + 1);
      }
      if (seen.size > countTotal || info.hasNextPage && (!connection.nodes.length || seen.size >= countTotal)) throw new Error("Inconsistent merged pull request page count.");
      if (!info.hasNextPage) {
        if (seen.size !== countTotal) throw new Error("Merged pull request coverage is incomplete.");
        return total;
      }
      if (beforeWindow) return total;
      if (typeof info.endCursor !== "string" || !info.endCursor || cursors.has(info.endCursor)) throw new Error("Unsafe merged pull request cursor.");
      cursors.add(info.endCursor);
      cursor = info.endCursor;
    }
    throw new Error("Merged pull request page cap reached; complete totals are unavailable.");
  }
  for (const name of config.effectiveRepositories) {
    const root = `${API_ORIGIN}/repos/${name}`;
    const metadata = object((await client.request(root)).value);
    if (repositoryName(metadata.full_name) !== name || typeof metadata.private !== "boolean" || metadata.private && !options.includePrivate) throw new Error("Merged pull request repository identity or visibility mismatch.");
    if (metadata.private && config.title.toLowerCase().includes(name)) throw new Error("Custom titles must not contain private repository identities.");
    const initial = new URL(`${root}/pulls?state=closed&sort=updated&direction=desc&per_page=100&page=1`);
    let next = initial.href;
    let page = 0;
    let previousUpdated = Infinity;
    while (next) {
      if (++page > maxPages) throw new Error("Merged pull request page cap reached; complete totals are unavailable.");
      const link = new URL(next);
      if (link.origin !== API_ORIGIN || link.username || link.password || link.hash || link.pathname !== initial.pathname && !/^\/repositories\/\d+\/pulls$/.test(link.pathname) || link.searchParams.getAll("page").length !== 1 || link.searchParams.get("page") !== String(page)) throw new Error("Unsafe merged pull request pagination.");
      const url = new URL(initial);
      url.searchParams.set("page", String(page));
      const result = await client.request(url.href);
      if (!Array.isArray(result.value) || result.value.length > 100 || result.next && !result.value.length) throw new Error("Invalid merged pull request list.");
      let beforeWindow = false;
      for (const raw of result.value) {
        const item = object(raw);
        const number = count(item.number);
        if (number < 1 || item.state !== "closed" || typeof item.url !== "string" || item.url.toLowerCase() !== `${root}/pulls/${number}`) throw new Error("Merged pull request identity mismatch.");
        const base = object(object(item.base).repo);
        if (repositoryName(base.full_name) !== name || base.private !== metadata.private) throw new Error("Merged pull request base repository mismatch.");
        const key = `${name}:${number}`;
        if (seen.has(key)) throw new Error("Duplicate merged pull request during pagination.");
        seen.add(key);
        const created = instant(item.created_at), updated = instant(item.updated_at);
        if (created > updated || updated > previousUpdated) throw new Error("Invalid merged pull request chronology.");
        previousUpdated = updated;
        if (updated < from) beforeWindow = true;
        if (item.merged_at === null) continue;
        const merged = instant(item.merged_at);
        if (created > merged || merged > updated) throw new Error("Invalid merged pull request chronology.");
        if (authoredBy(item.user, config.username) && merged >= from && merged <= to) total = countValue(total + 1);
      }
      if (beforeWindow) break;
      next = result.next;
    }
  }
  return total;
}

// src/core/reviewed-prs.ts
async function collectRepositoryReviews(config, period, options) {
  const from = Date.parse(period.from), to = Date.parse(period.to);
  if (config.scope !== "repositories" || options.username !== config.username || typeof options.includePrivate !== "boolean" || options.includePrivate && !options.token || !Number.isFinite(from) || !Number.isFinite(to) || from > to) throw new Error("Invalid review collection context.");
  const { token, ...clientOptions } = options;
  const client = createClient({ ...clientOptions, ...options.includePrivate && token ? { token } : {} });
  const maxPages = options.maxPages ?? 10;
  let requests = 0;
  const request = async (url) => {
    if (++requests > 1e3) throw new Error("Review request cap reached; complete totals are unavailable.");
    return client.request(url);
  };
  async function* pages(initial, numericPath) {
    let next = initial.href;
    let page = 0;
    while (next) {
      if (++page > maxPages) throw new Error("Review page cap reached; complete totals are unavailable.");
      const link = new URL(next);
      if (link.origin !== API_ORIGIN || link.username || link.password || link.hash || link.pathname !== initial.pathname && !numericPath.test(link.pathname) || link.searchParams.getAll("page").length !== 1 || link.searchParams.get("page") !== String(page)) throw new Error("Unsafe review pagination.");
      const url = new URL(initial);
      url.searchParams.set("page", String(page));
      const result = await request(url.href);
      if (!Array.isArray(result.value) || result.value.length > 100 || result.next && !result.value.length) throw new Error("Invalid review collection page.");
      yield result.value;
      next = result.next;
    }
  }
  let total = 0;
  const ids = /* @__PURE__ */ new Set();
  for (const name of config.effectiveRepositories) {
    const root = `${API_ORIGIN}/repos/${name}`;
    const metadata = object((await request(root)).value);
    if (typeof metadata.full_name !== "string" || metadata.full_name.toLowerCase() !== name || typeof metadata.private !== "boolean" || metadata.private && !options.includePrivate) throw new Error("Review repository identity or visibility mismatch.");
    if (metadata.private && config.title.toLowerCase().includes(name)) throw new Error("Custom titles must not contain private repository identities.");
    const pulls = /* @__PURE__ */ new Set();
    const initial = new URL(`${root}/pulls?state=all&sort=created&direction=desc&per_page=100&page=1`);
    for await (const items of pages(initial, /^\/repositories\/\d+\/pulls$/)) for (const raw of items) {
      const item = object(raw), base = object(object(item.base).repo);
      const number = count(item.number);
      if (number < 1 || !["open", "closed"].includes(String(item.state)) || typeof item.url !== "string" || item.url.toLowerCase() !== `${root}/pulls/${number}` || typeof base.full_name !== "string" || base.full_name.toLowerCase() !== name || base.private !== metadata.private || pulls.has(number)) throw new Error("Invalid or duplicate reviewed PR identity.");
      pulls.add(number);
      let reviewed = false;
      const reviews = new URL(`${root}/pulls/${number}/reviews?per_page=100&page=1`);
      const numericPath = new RegExp(`^/repositories/\\d+/pulls/${number}/reviews$`);
      for await (const records of pages(reviews, numericPath)) for (const record of records) {
        const review = object(record);
        const id = count(review.id);
        if (id < 1 || ids.has(id) || typeof review.pull_request_url !== "string" || review.pull_request_url.toLowerCase() !== `${root}/pulls/${number}` || !["PENDING", "APPROVED", "CHANGES_REQUESTED", "COMMENTED", "DISMISSED"].includes(String(review.state))) throw new Error("Invalid or duplicate review identity.");
        ids.add(id);
        const author = review.user === null ? null : object(review.user).login;
        if (author !== null && (typeof author !== "string" || !author)) throw new Error("Invalid review author.");
        if (review.state === "PENDING") continue;
        if (typeof review.submitted_at !== "string" || !Number.isFinite(Date.parse(review.submitted_at))) throw new Error("Invalid review submission date.");
        const submitted = Date.parse(review.submitted_at);
        if (typeof author === "string" && author.toLowerCase() === config.username && submitted >= from && submitted <= to) reviewed = true;
      }
      if (reviewed) total = countValue(total + 1);
    }
  }
  return total;
}

// src/core/public-repositories.ts
async function publicRepositories(config, client) {
  const repositories = [];
  const seen = /* @__PURE__ */ new Set();
  const accept = (raw, expected) => {
    const repo2 = object(raw);
    if (repo2.private !== false || typeof repo2.full_name !== "string" || !/^[\w.-]+\/[\w.-]{1,100}$/.test(repo2.full_name) || [".", ".."].includes(repo2.full_name.split("/")[1] ?? "")) {
      throw new Error("Public repository visibility or identity mismatch.");
    }
    const name = repo2.full_name.toLowerCase();
    if (expected ? name !== expected : name.split("/")[0] !== config.username) throw new Error("Unexpected repository ownership.");
    if (config.scope === "profile" && (typeof object(repo2.owner).login !== "string" || String(object(repo2.owner).login).toLowerCase() !== config.username)) throw new Error("Unexpected repository ownership.");
    if (seen.has(name)) throw new Error("Duplicate public repository; complete totals cannot be established.");
    seen.add(name);
    repositories.push(repo2);
  };
  if (config.scope === "repositories") {
    for (const name of config.effectiveRepositories) accept((await client.request(`${API_ORIGIN}/repos/${name}`)).value, name);
    return repositories;
  }
  const initial = new URL(`${API_ORIGIN}/users/${config.username}/repos?type=owner&sort=full_name&per_page=100&page=1`);
  let next = initial.href;
  const visited = /* @__PURE__ */ new Set();
  while (next) {
    if (visited.size >= 10) throw new Error("Public repository pagination limit reached; totals are incomplete.");
    const link = new URL(next);
    const page = link.searchParams.get("page") ?? "1";
    if (link.origin !== API_ORIGIN || link.username || link.password || link.hash || link.searchParams.getAll("page").length > 1 || link.pathname !== initial.pathname && !/^\/user\/\d+\/repos$/.test(link.pathname) || !/^[1-9]\d*$/.test(page) || Number(page) !== visited.size + 1) throw new Error("Unsafe public repository pagination.");
    visited.add(page);
    const url = new URL(initial);
    url.searchParams.set("page", page);
    const result = await client.request(url.href);
    if (!Array.isArray(result.value)) throw new Error("Invalid public repository list.");
    for (const raw of result.value) accept(raw);
    next = result.next;
  }
  return repositories;
}

// src/core/overview-data.ts
function demoOverview(config, now) {
  const provenance = { source: "rest", observedAt: now.toISOString() };
  const metrics = {
    stars: measuredMetric(1284, provenance),
    commits: measuredMetric(642, provenance),
    prs: measuredMetric(38, provenance),
    issues: measuredMetric(16, provenance),
    ...config.show.includes("merged_prs") ? { merged_prs: measuredMetric(27, provenance) } : {},
    ...config.show.includes("reviews") ? { reviews: measuredMetric(24, provenance) } : {},
    languages: unavailableMetric(["not-requested"]),
    activity: unavailableMetric(["not-requested"])
  };
  const policy = { scope: config.scope, visibility: "public", cache: "public", anonymousProfileCounts: config.scope === "profile" };
  return createDataSnapshot(config, policy, now, metrics);
}
async function collectPublicOverview(config, options = {}) {
  if (config.scope !== "repositories") throw new Error("Live collection currently requires scope=repositories. Use --demo for a profile preview.");
  const policy = collectionAccessPolicy(config, { environment: "personal", includePrivate: false, evidence: null });
  const clock = options.now ?? (() => /* @__PURE__ */ new Date());
  const started = clock();
  const window = createActivityPeriod(started);
  const client = createClient({ username: config.username, ...options.transport ? { transport: options.transport } : {} });
  const totals = { stars: 0, commits: 0, prs: 0, issues: 0 };
  const days = Object.fromEntries(window.dates.map((date) => [date, 0]));
  const needsActivity = options.includeCalendar || config.show.some((key) => ["commits", "prs", "issues"].includes(key));
  for (const metadata of await publicRepositories(config, client)) {
    const repository2 = String(metadata.full_name).toLowerCase();
    if (config.show.includes("stars")) {
      if (typeof metadata.stargazers_count !== "number") throw new Error("Invalid public repository star count.");
      totals.stars = countValue(totals.stars + countValue(metadata.stargazers_count));
    }
    if (!needsActivity) continue;
    const activity = await collectRepositoryActivity({ username: config.username, repository: repository2, includePrivate: false, excludeRepositories: [], window, ...options.transport ? { transport: options.transport } : {} });
    if (activity.status !== "complete" || !activity.counts) throw new Error("Public repository activity is incomplete. Previous output is preserved.");
    totals.commits = countValue(totals.commits + activity.counts.commits);
    totals.prs = countValue(totals.prs + activity.counts.pullRequests);
    totals.issues = countValue(totals.issues + activity.counts.issues);
    if (options.includeCalendar) {
      if (!activity.calendar) throw new Error("Public repository calendar is incomplete.");
      for (const day of calendarValue(window, activity.calendar).days) days[day.date] = countValue((days[day.date] ?? 0) + day.count);
    }
  }
  const provenance = { source: "rest", observedAt: started.toISOString() };
  const snapshot = createDataSnapshot(config, policy, clock(), {
    stars: config.show.includes("stars") ? measuredMetric(totals.stars, provenance) : unavailableMetric(["not-requested"]),
    commits: config.show.includes("commits") ? measuredMetric(totals.commits, provenance) : unavailableMetric(["not-requested"]),
    prs: config.show.includes("prs") ? measuredMetric(totals.prs, provenance) : unavailableMetric(["not-requested"]),
    issues: config.show.includes("issues") ? measuredMetric(totals.issues, provenance) : unavailableMetric(["not-requested"]),
    languages: unavailableMetric(["not-requested"]),
    activity: options.includeCalendar ? measuredMetric(calendarValue(window, days), provenance) : unavailableMetric(["not-requested"])
  }, window);
  return snapshot;
}

// src/core/profile-overview.ts
var QUERY2 = `query PublicOverview($login: String!, $from: DateTime!, $to: DateTime!, $reviews: Boolean!) {
 user(login: $login) { contributionsCollection(from: $from, to: $to) {
  startedAt endedAt totalCommitContributions totalIssueContributions totalPullRequestContributions
  totalPullRequestReviewContributions @include(if: $reviews)
 } }
}`;
async function collectProfileOverview(config, options) {
  if (config.scope !== "profile") throw new Error("Profile collection requires profile scope.");
  const needsActivity = config.show.some((key) => ["commits", "prs", "reviews", "issues"].includes(key));
  if (needsActivity && (!options.publicOnlyConfirmed || !options.token)) throw new Error("Profile collection requires GITOGRAPHY_TOKEN and --public-token-only confirmation.");
  const clock = options.now ?? (() => /* @__PURE__ */ new Date());
  const started = clock();
  const period = createActivityPeriod(started);
  const client = createClient({ username: config.username, ...needsActivity && options.token ? { token: options.token } : {}, ...options.transport ? { transport: options.transport } : {} });
  const number = (value) => {
    if (typeof value !== "number") throw new Error("Invalid profile count.");
    return countValue(value);
  };
  const counts = { commits: 0, prs: 0, reviews: 0, issues: 0 };
  if (needsActivity) {
    const result = await client.request(`${API_ORIGIN}/graphql`, { query: QUERY2, variables: { login: config.username, from: period.from, to: period.to, reviews: config.show.includes("reviews") } });
    const envelope = object(result.value);
    if ("errors" in envelope) throw new Error("Profile query failed; partial data was rejected.");
    const data = object(envelope.data);
    if (data.user === null) throw new Error("GitHub profile not found.");
    const contributions = object(object(data.user).contributionsCollection);
    if (typeof contributions.startedAt !== "string" || typeof contributions.endedAt !== "string" || Date.parse(contributions.startedAt) !== Date.parse(period.from) || Math.floor(Date.parse(contributions.endedAt) / 1e3) !== Math.floor(Date.parse(period.to) / 1e3)) {
      throw new Error("Profile activity period did not match the requested interval.");
    }
    counts.commits = number(contributions.totalCommitContributions);
    counts.prs = number(contributions.totalPullRequestContributions);
    counts.issues = number(contributions.totalIssueContributions);
    if (config.show.includes("reviews")) counts.reviews = number(contributions.totalPullRequestReviewContributions);
  }
  let stars = 0;
  if (config.show.includes("stars")) for (const repo2 of await publicRepositories(config, client)) {
    stars = countValue(stars + number(repo2.stargazers_count));
  }
  const finished = clock();
  const policy = collectionAccessPolicy(config, { environment: "personal", includePrivate: false, evidence: needsActivity ? {
    publicOnly: options.publicOnlyConfirmed,
    publicProfile: true,
    privateProfile: false,
    privateOwnedRepositories: false,
    verifiedRepositories: []
  } : null });
  const snapshot = createDataSnapshot(config, policy, finished, {
    stars: config.show.includes("stars") ? measuredMetric(stars, { source: "rest", observedAt: started.toISOString() }) : unavailableMetric(["not-requested"]),
    commits: config.show.includes("commits") ? measuredMetric(counts.commits, { source: "graphql", observedAt: started.toISOString() }) : unavailableMetric(["not-requested"]),
    prs: config.show.includes("prs") ? measuredMetric(counts.prs, { source: "graphql", observedAt: started.toISOString() }) : unavailableMetric(["not-requested"]),
    issues: config.show.includes("issues") ? measuredMetric(counts.issues, { source: "graphql", observedAt: started.toISOString() }) : unavailableMetric(["not-requested"]),
    languages: unavailableMetric(["not-requested"]),
    activity: unavailableMetric(["not-requested"]),
    ...config.show.includes("reviews") ? { reviews: measuredMetric(counts.reviews, { source: "graphql", observedAt: started.toISOString() }) } : {}
  }, period);
  return snapshot;
}

// src/core/language-data.ts
async function collectLanguages(config, options = {}) {
  const clock = options.now ?? (() => /* @__PURE__ */ new Date());
  const started = clock();
  const lists = [];
  const client = createClient({ username: config.username, ...options.transport ? { transport: options.transport } : {} });
  if (options.demo) lists.push([{ name: "TypeScript", bytes: 5600 }, { name: "Python", bytes: 2400 }, { name: "JavaScript", bytes: 1200 }, { name: "CSS", bytes: 800 }]);
  else {
    const repositories = await publicRepositories(config, client);
    const selected = [];
    for (const repo2 of repositories) {
      if (typeof repo2.fork !== "boolean") throw new Error("Invalid public language repository.");
      if (!repo2.fork) selected.push(String(repo2.full_name).toLowerCase());
    }
    if (selected.length > 100) throw new Error("Language request cap exceeded.");
    for (const name of selected) {
      const response = await client.request(`${API_ORIGIN}/repos/${name}/languages`);
      lists.push(Object.entries(object(response.value)).map(([language, bytes]) => {
        if (typeof bytes !== "number") throw new Error("Invalid language byte count.");
        return { name: language, bytes: countValue(bytes) };
      }));
    }
  }
  const finished = clock();
  const snapshot = createDataSnapshot(config, { scope: config.scope, visibility: "public", cache: "public", anonymousProfileCounts: config.scope === "profile" }, finished, {
    stars: unavailableMetric(["not-requested"]),
    commits: unavailableMetric(["not-requested"]),
    prs: unavailableMetric(["not-requested"]),
    issues: unavailableMetric(["not-requested"]),
    languages: measuredMetric(aggregateLanguages(lists, config.excludeLanguages), { source: "rest", observedAt: started.toISOString() }),
    activity: unavailableMetric(["not-requested"])
  });
  return snapshot;
}

// src/core/activity-stats.ts
function activityStats(period, calendar) {
  if (calendar.days.length !== 365) throw new Error("Activity statistics require a complete calendar.");
  const validated = calendarValue(period, Object.fromEntries(calendar.days.map((day) => [day.date, day.count])));
  if (validated.total !== calendar.total) throw new Error("Calendar total mismatch.");
  return summarizeActivityDays(validated.days);
}
function summarizeActivityDays(days) {
  let activeDays = 0;
  let longestStreak = 0;
  let run = 0;
  for (const day of days) {
    if (day.count > 0) {
      activeDays++;
      run++;
      longestStreak = Math.max(longestStreak, run);
    } else run = 0;
  }
  const end = days.length - (days.at(-1)?.count ? 1 : 2);
  let currentStreak = 0;
  for (let index = end; index >= 0 && (days[index]?.count ?? 0) > 0; index--) currentStreak++;
  return { activeDays, currentStreak, longestStreak, currentThrough: currentStreak ? days[end]?.date ?? null : null };
}

// src/core/profile-history.ts
function datesBetween(from, to) {
  const dates = [];
  for (let time2 = Date.parse(from); time2 <= Date.parse(to); time2 += 864e5) dates.push(new Date(time2).toISOString().slice(0, 10));
  return dates;
}
async function collectProfileHistory(config, period, annual, options) {
  if (config.scope !== "profile" || config.streakPeriod !== "all-time" || !config.show.includes("streaks")) throw new Error("Profile history configuration mismatch.");
  const endYear = new Date(period.to).getUTCFullYear();
  const annualCounts = new Map(annual.days.map((day) => [day.date, day.count]));
  let firstYear = Number(period.from.slice(0, 4)) - 1;
  const days = [];
  if (options.demo) {
    datesBetween(`${firstYear}-01-01T00:00:00Z`, period.to).forEach((date, index) => days.push({ date, count: annualCounts.get(date) ?? (index % 9 < 6 ? 1 : 0) }));
  } else {
    if (!options.token || !options.includePrivate && options.publicOnlyConfirmed !== true) throw new Error("Profile history requires an authorized profile credential.");
    const client = createClient({ username: config.username, token: options.token, ...options.transport ? { transport: options.transport } : {} });
    const lookup = object((await client.request(`${API_ORIGIN}/graphql`, { query: "query ProfileHistoryYears($login: String!) { user(login: $login) { login createdAt contributionsCollection { contributionYears } } }", variables: { login: config.username } })).value);
    if ("errors" in lookup) throw new Error("Profile history lookup failed.");
    const user = object(object(lookup.data).user);
    if (typeof user.login !== "string" || user.login.toLowerCase() !== config.username || typeof user.createdAt !== "string" || !Number.isFinite(Date.parse(user.createdAt)) || Date.parse(user.createdAt) > Date.parse(period.to)) throw new Error("Invalid profile history identity.");
    const createdYear = new Date(user.createdAt).getUTCFullYear();
    const years = object(user.contributionsCollection).contributionYears;
    if (!Array.isArray(years) || years.some((year) => !Number.isInteger(year) || year < 2005 || year > endYear) || new Set(years).size !== years.length) throw new Error("Invalid profile history years.");
    firstYear = Math.min(createdYear, ...years);
    if (firstYear < 2005 || endYear - firstYear >= 100) throw new Error("Profile history exceeds supported bounds.");
    for (let year = firstYear; year <= endYear; year++) {
      const from = `${year}-01-01T00:00:00.000Z`;
      const to = year === endYear ? period.to : `${year}-12-31T23:59:59.999Z`;
      const expected = datesBetween(from, to);
      const result = await client.request(`${API_ORIGIN}/graphql`, { query: "query ProfileHistoryYear($login: String!, $from: DateTime!, $to: DateTime!) { user(login: $login) { contributionsCollection(from: $from, to: $to) { startedAt endedAt hasActivityInThePast contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } } } } }", variables: { login: config.username, from, to } });
      const collection = profileCollection(result.value, { from, to });
      if (typeof collection.hasActivityInThePast !== "boolean" || year === firstYear && collection.hasActivityInThePast) throw new Error("Earlier profile activity could not be covered.");
      const calendar = object(collection.contributionCalendar);
      if (!Array.isArray(calendar.weeks)) throw new Error("Invalid historical calendar.");
      const counts = /* @__PURE__ */ new Map();
      const allowed = new Set(expected);
      for (const rawWeek of calendar.weeks) {
        const values = object(rawWeek).contributionDays;
        if (!Array.isArray(values)) throw new Error("Invalid historical dates.");
        for (const raw of values) {
          const value = object(raw);
          if (typeof value.date !== "string" || !allowed.has(value.date) || counts.has(value.date)) throw new Error("Invalid or duplicate historical date.");
          counts.set(value.date, count(value.contributionCount));
        }
      }
      if (counts.size !== expected.length) throw new Error("Historical calendar coverage is incomplete.");
      const total = [...counts.values()].reduce((sum, value) => count(sum + value), 0);
      if (total !== count(calendar.totalContributions)) throw new Error("Historical calendar total mismatch.");
      for (const date of expected) days.push({ date, count: counts.get(date) ?? 0 });
    }
  }
  const historicalCounts = new Map(days.map((day) => [day.date, day.count]));
  for (const day of annual.days) if ((historicalCounts.get(day.date) ?? 0) !== day.count) throw new Error("Historical and annual profile calendars are inconsistent.");
  return { ...summarizeActivityDays(days), from: `${firstYear}-01-01`, to: period.to };
}

// src/core/calendar-data.ts
var QUERY3 = `query Calendar($login: String!, $from: DateTime!, $to: DateTime!) {
 user(login: $login) { contributionsCollection(from: $from, to: $to) {
  startedAt endedAt contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
 } }
}`;
async function collectCalendar(config, options = {}) {
  const clock = options.now ?? (() => /* @__PURE__ */ new Date());
  const started = clock();
  const period = createActivityPeriod(started);
  const counts = Object.fromEntries(period.dates.map((date) => [date, 0]));
  let validatedCalendar;
  if (options.demo) period.dates.forEach((date, i) => {
    counts[date] = i % 7 < 5 ? i * 17 % 11 : 0;
  });
  else if (config.scope === "profile") {
    if (!options.token || options.publicOnlyConfirmed !== true) throw new Error("Profile calendar requires GITOGRAPHY_TOKEN and --public-token-only confirmation.");
    if ([...options.token].some((char) => char.charCodeAt(0) < 33 || char.charCodeAt(0) > 126)) throw new Error("Invalid public credential format.");
    const client = createClient({ username: config.username, token: options.token, ...options.transport ? { transport: options.transport } : {} });
    const response = await client.request(`${API_ORIGIN}/graphql`, { query: QUERY3, variables: { login: config.username, from: period.from, to: period.to } });
    validatedCalendar = profileCalendar(profileCollection(response.value, period), period);
  } else {
    for (const repository2 of config.effectiveRepositories) {
      const result = await collectRepositoryActivity({ username: config.username, repository: repository2, includePrivate: false, excludeRepositories: [], window: period, ...options.transport ? { transport: options.transport } : {} });
      if (result.status !== "complete" || !result.calendar) throw new Error("Repository calendar collection is incomplete.");
      const validated = calendarValue(period, result.calendar);
      for (const day of validated.days) counts[day.date] = countValue((counts[day.date] ?? 0) + day.count);
    }
  }
  const policy = options.demo ? { scope: config.scope, visibility: "public", cache: "public", anonymousProfileCounts: config.scope === "profile" } : collectionAccessPolicy(config, { environment: "personal", includePrivate: false, evidence: config.scope === "profile" ? {
    publicOnly: options.publicOnlyConfirmed === true,
    publicProfile: true,
    privateProfile: false,
    privateOwnedRepositories: false,
    verifiedRepositories: []
  } : null });
  const calendar = validatedCalendar ?? calendarValue(period, counts);
  const history = config.streakPeriod === "all-time" ? await collectProfileHistory(config, period, calendar, options) : null;
  const snapshot = createDataSnapshot(config, policy, clock(), {
    stars: unavailableMetric(["not-requested"]),
    commits: unavailableMetric(["not-requested"]),
    prs: unavailableMetric(["not-requested"]),
    issues: unavailableMetric(["not-requested"]),
    languages: unavailableMetric(["not-requested"]),
    activity: measuredMetric(calendar, { source: config.scope === "profile" && !options.demo ? "graphql" : "rest", observedAt: started.toISOString() }),
    ...history ? { activityHistory: measuredMetric(history, { source: "graphql", observedAt: period.to }) } : {}
  }, period);
  return snapshot;
}

// src/core/card-data.ts
async function collectCard(config, options = {}) {
  const clock = options.now ?? (() => /* @__PURE__ */ new Date());
  const started = clock();
  const period = createActivityPeriod(started);
  const shared = { ...options, now: () => started };
  const metrics = {
    stars: unavailableMetric(["not-requested"]),
    commits: unavailableMetric(["not-requested"]),
    prs: unavailableMetric(["not-requested"]),
    issues: unavailableMetric(["not-requested"]),
    languages: unavailableMetric(["not-requested"]),
    activity: unavailableMetric(["not-requested"])
  };
  const overview = config.show.filter((key) => key !== "languages" && key !== "activity" && key !== "streaks" && key !== "merged_prs").filter((key) => key !== "reviews" || config.scope === "profile");
  const activity = config.show.includes("activity") || config.show.includes("streaks");
  if (!options.demo && config.scope === "profile" && (overview.some((key) => key !== "stars") || activity || config.show.includes("merged_prs")) && (!options.token || options.publicOnlyConfirmed !== true)) {
    throw new Error("Profile collection requires GITOGRAPHY_TOKEN and --public-token-only confirmation.");
  }
  let repositoryCalendar;
  if (config.scope === "repositories" && config.show.includes("reviews")) metrics.reviews = measuredMetric(options.demo ? 24 : await collectRepositoryReviews(config, period, { username: config.username, includePrivate: false, ...options.transport ? { transport: options.transport } : {} }), { source: "rest", observedAt: period.to });
  if (config.show.includes("merged_prs")) metrics.merged_prs = measuredMetric(options.demo ? 27 : await collectMergedPullRequests(config, period, { username: config.username, includePrivate: false, ...config.scope === "profile" && options.token ? { token: options.token } : {}, ...options.transport ? { transport: options.transport } : {} }), { source: config.scope === "profile" ? "graphql" : "rest", observedAt: period.to });
  if (overview.length) {
    const sectionConfig = { ...config, show: overview };
    const snapshot2 = options.demo ? demoOverview(sectionConfig, started) : config.scope === "profile" ? await collectProfileOverview(sectionConfig, {
      ...shared,
      token: options.token,
      publicOnlyConfirmed: options.publicOnlyConfirmed === true
    }) : await collectPublicOverview(sectionConfig, { ...shared, includeCalendar: activity });
    for (const key of overview) metrics[key] = snapshot2.metrics[key] ?? unavailableMetric(["not-requested"]);
    if (!options.demo && config.scope === "repositories" && activity) repositoryCalendar = snapshot2;
  }
  if (config.show.includes("languages")) {
    const snapshot2 = await collectLanguages({ ...config, show: ["languages"] }, shared);
    metrics.languages = snapshot2.metrics.languages;
  }
  if (activity) {
    const snapshot2 = repositoryCalendar ?? await collectCalendar({ ...config, show: config.show.filter((key) => key === "activity" || key === "streaks") }, shared);
    metrics.activity = snapshot2.metrics.activity;
    if (snapshot2.metrics.activityHistory) metrics.activityHistory = snapshot2.metrics.activityHistory;
  }
  const snapshot = createDataSnapshot(config, {
    scope: config.scope,
    visibility: "public",
    cache: "public",
    anonymousProfileCounts: config.scope === "profile"
  }, clock(), metrics, period);
  return snapshot;
}

// src/action/credentials.ts
async function verifyProfileCredential(username, token, includePrivate, ownedRepositories2, activity, transport, mergedPullRequests = false) {
  if (!/^gh[po]_/.test(token)) throw new ActionError("Automatic profile verification requires a classic PAT or OAuth token with verifiable scopes. Fine-grained and installation tokens are not verified for profile aggregates.");
  const client = createClient({ username, token, ...transport ? { transport } : {} });
  let response;
  try {
    response = await client.request(`${API_ORIGIN}/user`);
  } catch {
    throw new ActionError("GitHub credential authentication failed.");
  }
  const login2 = object(response.value).login;
  if (typeof login2 !== "string" || !/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(login2) || response.oauthScopes === null) throw new ActionError("GitHub did not provide verifiable credential identity and OAuth scopes.");
  const scopes = response.oauthScopes.split(",").map((scope) => scope.trim()).filter(Boolean);
  if (!includePrivate) {
    if (scopes.some((scope) => scope !== "public_repo")) throw new ActionError("Public profile activity requires a token with no private access: a classic token with no scopes, or only public_repo.");
    return;
  }
  if (login2.toLowerCase() !== username) throw new ActionError("Private profile collection requires a credential belonging to the requested user.");
  if (ownedRepositories2 && !scopes.includes("repo")) throw new ActionError("Private profile stars/languages require complete owned-repository access. Use repository scope with a selected-repository token, or a separately authorized classic repo credential.");
  if (mergedPullRequests && !scopes.includes("repo")) throw new ActionError("Private profile merged PRs require classic repo access in addition to profile-reading access. A read:user token alone cannot read private PR records.");
  if (activity && !scopes.includes("read:user") && !scopes.includes("user")) throw new ActionError("Private profile activity requires the read:user scope.");
}

// src/action/data.ts
function emptyMetrics() {
  return { stars: unavailableMetric(["not-requested"]), commits: unavailableMetric(["not-requested"]), prs: unavailableMetric(["not-requested"]), issues: unavailableMetric(["not-requested"]), languages: unavailableMetric(["not-requested"]), activity: unavailableMetric(["not-requested"]) };
}
function repository(raw, expectedOwner, expected) {
  const value = object(raw);
  if (typeof value.full_name !== "string" || typeof value.private !== "boolean" || !/^[\w.-]+\/[\w.-]{1,100}$/.test(value.full_name) || [".", ".."].includes(value.full_name.split("/")[1] ?? "")) throw new ActionError("Invalid repository identity or visibility.");
  const name = value.full_name.toLowerCase();
  if (expected) {
    if (name !== expected) throw new ActionError("Repository identity did not match the requested scope.");
  } else {
    const owner = object(value.owner).login;
    if (name.split("/")[0] !== expectedOwner || typeof owner !== "string" || owner.toLowerCase() !== expectedOwner) throw new ActionError("Repository ownership did not match the requested user.");
  }
  return value;
}
async function ownedRepositories(client, username) {
  const initial = new URL(`${API_ORIGIN}/user/repos?affiliation=owner&visibility=all&sort=full_name&per_page=100&page=1`);
  let next = initial.href;
  const names = /* @__PURE__ */ new Set();
  const values = [];
  let pageNumber = 1;
  while (next) {
    if (pageNumber > 10) throw new ActionError("Owned repository pagination is incomplete.");
    const link = new URL(next);
    if (link.origin !== API_ORIGIN || link.username || link.password || link.hash || link.pathname !== initial.pathname || link.searchParams.getAll("page").length !== 1 || link.searchParams.get("page") !== String(pageNumber)) throw new ActionError("Unsafe owned repository pagination.");
    const url = new URL(initial);
    url.searchParams.set("page", String(pageNumber));
    const result = await client.request(url.href);
    if (!Array.isArray(result.value)) throw new ActionError("Invalid owned repository list.");
    for (const raw of result.value) {
      const value = repository(raw, username);
      const name = String(value.full_name).toLowerCase();
      if (names.has(name)) throw new ActionError("Duplicate owned repository.");
      names.add(name);
      values.push(value);
    }
    next = result.next;
    pageNumber++;
  }
  return values;
}
async function metadataMetrics(config, client, repositories, metrics, period) {
  const provenance = { source: "rest", observedAt: period.to };
  if (config.show.includes("stars")) metrics.stars = measuredMetric(repositories.reduce((sum, value) => countValue(sum + count(value.stargazers_count)), 0), provenance);
  if (config.show.includes("languages")) {
    const lists = [];
    let requests = 0;
    for (const value of repositories) {
      if (typeof value.fork !== "boolean") throw new ActionError("Invalid repository fork state.");
      if (value.fork) continue;
      if (++requests > 100) throw new ActionError("Language request limit reached.");
      const result = object((await client.request(`${API_ORIGIN}/repos/${String(value.full_name).toLowerCase()}/languages`)).value);
      lists.push(Object.entries(result).map(([name, bytes]) => ({ name, bytes: count(bytes) })));
    }
    metrics.languages = measuredMetric(aggregateLanguages(lists, config.excludeLanguages), provenance);
  }
}
async function collectActionCard(config, options) {
  const profileContributions = config.scope === "profile" && config.show.some((key) => ["commits", "prs", "reviews", "issues", "activity", "streaks"].includes(key));
  const profileMerged = config.scope === "profile" && config.show.includes("merged_prs");
  const profileActivity = profileContributions || profileMerged;
  const calendarRequested = config.show.includes("activity") || config.show.includes("streaks");
  const owned = config.show.some((key) => key === "stars" || key === "languages");
  if (!options.includePrivate) {
    if (profileActivity) {
      if (!options.token) throw new ActionError("Profile activity requires a verifiable credential.");
      await verifyProfileCredential(config.username, options.token, false, false, true, options.transport);
    }
    return collectCard(config, { ...profileActivity ? { token: options.token, publicOnlyConfirmed: true } : {}, ...options.transport ? { transport: options.transport } : {}, ...options.now ? { now: options.now } : {} });
  }
  if (!options.token) throw new ActionError("Private collection requires an explicit credential.");
  if (config.scope === "profile") await verifyProfileCredential(config.username, options.token, true, owned, profileActivity, options.transport, profileMerged);
  const clock = options.now ?? (() => /* @__PURE__ */ new Date());
  const period = createActivityPeriod(clock());
  const client = createClient({ username: config.username, token: options.token, ...options.transport ? { transport: options.transport } : {} });
  const metrics = emptyMetrics();
  const repositories = [];
  if (config.scope === "repositories" && config.show.includes("reviews")) metrics.reviews = measuredMetric(await collectRepositoryReviews(config, period, { username: config.username, token: options.token, includePrivate: true, ...options.transport ? { transport: options.transport } : {} }), { source: "rest", observedAt: period.to });
  if (config.show.includes("merged_prs")) metrics.merged_prs = measuredMetric(await collectMergedPullRequests(config, period, { username: config.username, token: options.token, includePrivate: true, ...options.transport ? { transport: options.transport } : {} }), { source: config.scope === "profile" ? "graphql" : "rest", observedAt: period.to });
  if (config.scope === "profile") {
    if (profileContributions) {
      const fields = `${calendarRequested ? "contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }" : ""} ${config.show.includes("reviews") ? "totalPullRequestReviewContributions" : ""}`;
      const query = `query PersonalProfile($login: String!, $from: DateTime!, $to: DateTime!) { user(login: $login) { contributionsCollection(from: $from, to: $to) { startedAt endedAt totalCommitContributions totalPullRequestContributions totalIssueContributions ${fields} } } }`;
      const value = profileCollection((await client.request(`${API_ORIGIN}/graphql`, { query, variables: { login: config.username, from: period.from, to: period.to } })).value, period);
      const provenance = { source: "graphql", observedAt: period.to };
      if (config.show.includes("commits")) metrics.commits = measuredMetric(count(value.totalCommitContributions), provenance);
      if (config.show.includes("prs")) metrics.prs = measuredMetric(count(value.totalPullRequestContributions), provenance);
      if (config.show.includes("issues")) metrics.issues = measuredMetric(count(value.totalIssueContributions), provenance);
      if (config.show.includes("reviews")) metrics.reviews = measuredMetric(count(value.totalPullRequestReviewContributions), provenance);
      if (calendarRequested) metrics.activity = measuredMetric(profileCalendar(value, period), provenance);
    }
    if (owned) repositories.push(...await ownedRepositories(client, config.username));
  } else {
    const kinds = calendarRequested ? ["commits", "pullRequests", "issues"] : [
      ...config.show.includes("commits") ? ["commits"] : [],
      ...config.show.includes("prs") ? ["pullRequests"] : [],
      ...config.show.includes("issues") ? ["issues"] : []
    ];
    const totals = { commits: 0, prs: 0, issues: 0 };
    const days = Object.fromEntries(period.dates.map((date) => [date, 0]));
    for (const name of config.effectiveRepositories) {
      repositories.push(repository((await client.request(`${API_ORIGIN}/repos/${name}`)).value, config.username, name));
      if (!kinds.length) continue;
      const result = await collectRepositoryActivity({ username: config.username, repository: name, includePrivate: true, token: options.token, excludeRepositories: [], window: period, kinds, ...options.transport ? { transport: options.transport } : {} });
      if (result.status !== "complete" || !result.counts) throw new ActionError("Selected repository activity access or coverage is incomplete.");
      totals.commits = countValue(totals.commits + result.counts.commits);
      totals.prs = countValue(totals.prs + result.counts.pullRequests);
      totals.issues = countValue(totals.issues + result.counts.issues);
      if (calendarRequested) {
        if (!result.calendar) throw new ActionError("Selected repository calendar is incomplete.");
        for (const day of calendarValue(period, result.calendar).days) days[day.date] = countValue((days[day.date] ?? 0) + day.count);
      }
    }
    const provenance = { source: "rest", observedAt: period.to };
    if (config.show.includes("commits")) metrics.commits = measuredMetric(totals.commits, provenance);
    if (config.show.includes("prs")) metrics.prs = measuredMetric(totals.prs, provenance);
    if (config.show.includes("issues")) metrics.issues = measuredMetric(totals.issues, provenance);
    if (calendarRequested) metrics.activity = measuredMetric(calendarValue(period, days), provenance);
  }
  if (repositories.some((value) => value.private === true && config.title.toLowerCase().includes(String(value.full_name).toLowerCase()))) throw new ActionError("Custom titles must not contain private repository identities.");
  await metadataMetrics(config, client, repositories, metrics, period);
  if (config.streakPeriod === "all-time") {
    if (metrics.activity.status !== "complete") throw new ActionError("Complete activity is required for historical streaks.");
    metrics.activityHistory = measuredMetric(await collectProfileHistory(config, period, metrics.activity.value, { token: options.token, includePrivate: true, ...options.transport ? { transport: options.transport } : {} }), { source: "graphql", observedAt: period.to });
  }
  const policy = collectionAccessPolicy(config, { environment: "personal", includePrivate: true, evidence: {
    publicOnly: false,
    publicProfile: profileActivity,
    privateProfile: profileActivity,
    privateOwnedRepositories: config.scope === "profile" && owned,
    privateMergedPullRequests: profileMerged,
    verifiedRepositories: config.scope === "repositories" ? config.effectiveRepositories : []
  } });
  const snapshot = createDataSnapshot(config, policy, clock(), metrics);
  snapshot.period = period;
  return snapshot;
}

// src/core/render.ts
var countFormatter = new Intl.NumberFormat("en-US");
function formatCount(value) {
  return countFormatter.format(value);
}
function escapeSvg(value) {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[character] ?? character);
}
var labels = { stars: "Stars", commits: "Commits", prs: "Pull requests", merged_prs: "Merged PRs", reviews: "PRs reviewed", issues: "Issues" };
function isOverview(value) {
  return Object.hasOwn(labels, value);
}
function shorten(value, max) {
  const points = [...value];
  return points.length > max ? `${points.slice(0, max - 1).join("")}\u2026` : value;
}
function renderOverview(config, snapshot, options = {}) {
  if (snapshot.scope !== config.scope || snapshot.username !== config.username || snapshot.activityDefinition !== (config.scope === "profile" ? "github-profile-contributions" : "selected-repository-activity")) {
    throw new Error("Renderer configuration and data scope do not match.");
  }
  if (!config.show.every(isOverview)) throw new Error("Only overview metrics are supported by this renderer.");
  const width = 580;
  const height = 276;
  const { bg, text, accent, border } = config.colors;
  const scope = config.scope === "profile" ? "GitHub profile" : "Selected repositories";
  const displayed = config.show.filter(isOverview);
  const resultFor = (key) => snapshot.metrics[key] ?? unavailableMetric(["not-requested"]);
  const allComplete = displayed.every((key) => resultFor(key).status === "complete");
  const notes = [options.demo ? "Sample data" : null, snapshot.visibility === "private-authorized" ? "Private data enabled" : null, !allComplete ? "Incomplete data" : null].filter(Boolean).join(" \xB7 ");
  const description = `${scope}. Last 365 days in UTC; today is partial. ${displayed.map((key) => {
    const result = resultFor(key);
    return `${labels[key]}: ${result.status === "unavailable" ? "unavailable" : `${result.value}${result.status === "partial" ? " (partial sample)" : ""}`}`;
  }).join(". ")}. ${notes}${displayed.includes("merged_prs") ? ". Merged PRs are authored by the user and counted by merge date, across all target branches. Only visible PR records are included; anonymous private contribution counts are not added." : ""}`;
  const reviewDescription = displayed.includes("reviews") ? " PRs reviewed counts each PR once in the period, regardless of repeated reviews. Profile scope follows GitHub review contribution eligibility; repository scope uses submitted review dates, excluding pending reviews and standalone comments." : "";
  const nodes = [];
  const line = (x, y, value, size = 12, color = text, weight = 400) => {
    nodes.push(`<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="#${color}">${escapeSvg(value)}</text>`);
  };
  nodes.push(`<rect x=".5" y=".5" width="579" height="275" rx="16" fill="#${bg}" stroke="#${border}"/>`);
  nodes.push(`<path d="M24 28h4v12h-4zm8-6h4v18h-4zm8 10h4v8h-4z" fill="#${accent}"/>`);
  line(54, 38, shorten(config.title, 26), 20, text, 600);
  line(24, 62, `@${config.username}`, 13);
  line(24, 89, scope, 12, accent, 600);
  line(24, 109, "Last 365 days \xB7 UTC");
  const column = 536 / displayed.length;
  displayed.forEach((key, index) => {
    const result = resultFor(key);
    const x = 24 + index * column;
    const value = result.status === "unavailable" ? "\u2014" : formatCount(result.value);
    const size = Math.min(29, Math.floor((column - 12) / Math.max([...value].length, 1) / 0.65));
    line(x, 153, value, Math.max(8, size), text, 600);
    line(x, 175, labels[key], 12, text, 600);
    line(x, 192, result.status === "partial" ? "Partial sample" : result.status === "unavailable" ? "Unavailable" : key === "stars" ? "Current" : key === "merged_prs" ? "By merge date" : key === "reviews" ? "Unique PRs" : key === "commits" && config.scope === "repositories" ? "Default branch" : "Last 365 days", 10);
  });
  nodes.push(`<path d="M24 204H556" stroke="#${border}"/>`);
  const observed = displayed.flatMap((key) => {
    const source = resultFor(key).provenance;
    return source ? [source.observedAt] : [];
  }).sort();
  const updated = observed[0];
  line(24, 223, updated ? `Oldest data: ${updated.slice(0, 10)} \xB7 ${updated.slice(11, 16)} UTC` : "No data available", 10);
  line(24, 242, "Today is partial", 10);
  line(24, 260, notes || "Gitography", 10, accent, 600);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title description"><title id="title">${escapeSvg(config.title)}</title><desc id="description">${escapeSvg(description + reviewDescription)}</desc><g font-family="Segoe UI, Arial, sans-serif">${nodes.join("")}</g></svg>`;
}

// src/core/render-language-motion.ts
function languageMotion(config) {
  const text = config.colors.text;
  const heading = `<text x="142" y="223" fill="#${text}" font-size="13" text-anchor="middle">Languages</text>`;
  const number = `<text x="142" y="246" fill="#${text}" font-size="22" font-weight="600" text-anchor="middle">100%</text>`;
  const donut = config.languageLayout === "donut";
  const result = { wrapSector: (svg) => svg, wrapBar: (svg) => svg, center: donut ? heading + number : "", extra: "", description: "" };
  if (config.languageMotion === "static") return result;
  if (config.languageMotion === "flow") {
    const gradientId = "language-flow-gradient";
    const start = config.languageLayout === "compact" ? 0 : 24;
    const stops = config.theme === "github-light" ? '<stop offset="0" stop-color="#172554" stop-opacity="0"/><stop offset=".28" stop-color="#172554" stop-opacity=".32"/><stop offset=".48" stop-color="#ffffff" stop-opacity=".95"/><stop offset=".58" stop-color="#ffffff" stop-opacity=".9"/><stop offset=".8" stop-color="#172554" stop-opacity=".32"/><stop offset="1" stop-color="#172554" stop-opacity="0"/>' : '<stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset=".35" stop-color="#ffffff" stop-opacity=".12"/><stop offset=".5" stop-color="#ffffff" stop-opacity=".85"/><stop offset=".65" stop-color="#ffffff" stop-opacity=".12"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/>';
    const wrap = (svg) => {
      const reflection = svg.replace(/fill="#[\da-f]+"/, `fill="url(#${gradientId})"`).replace(/<title>[\s\S]*?<\/title>/, "");
      return svg + `<g class="language-flow-light" opacity="0" aria-hidden="true" pointer-events="none">${reflection}</g>`;
    };
    result.wrapBar = wrap;
    result.wrapSector = wrap;
    result.extra = `<defs><linearGradient id="${gradientId}" gradientUnits="userSpaceOnUse" x1="${start - 110}" y1="0" x2="${start - 10}" y2="0">${stops}<animateTransform attributeName="gradientTransform" type="translate" values="0 0;0 0;680 0;680 0" keyTimes="0;.08;.7;1" dur="8s" repeatCount="indefinite"/></linearGradient></defs><style>@keyframes language-flow-visible{from,to{opacity:1}}.language-flow-light{animation:language-flow-visible 8s linear infinite}@media(prefers-reduced-motion:reduce){.language-flow-light{display:none;animation:none}}</style>`;
    result.description = " A decorative reflection sweeps from left to right across the complete colored bars in an 8-second loop with a quiet pause. Widths and percentage labels stay fixed at actual byte shares. The light does not encode changes in usage over time. Reduced motion shows the complete static chart.";
    return result;
  }
  if (config.languageMotion === "orbit") {
    const lightTheme = config.theme === "github-light";
    const halo = lightTheme ? "#d97706" : "#b9e2ff";
    const outline = lightTheme ? ' stroke="#593b15" stroke-width="1.3"' : "";
    result.extra = `<style>@keyframes language-orbit-turn{from{opacity:1;transform:rotate(0deg)}to{opacity:1;transform:rotate(360deg)}}.language-orbit-runner{opacity:0;transform-origin:142px 226px;animation:language-orbit-turn 14s linear infinite}@media(prefers-reduced-motion:reduce){.language-orbit-runner{display:none;animation:none}}</style><g class="language-orbit-runner" opacity="0" aria-hidden="true" pointer-events="none"><path d="M94.392 158.011A83 83 0 0 1 142 143" fill="none" stroke="${halo}" stroke-width="5" stroke-linecap="round" opacity=".18"/><path d="M120.518 145.829A83 83 0 0 1 142 143" fill="none" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round" opacity=".8"/><circle cx="142" cy="143" r="9" fill="${halo}" opacity=".11"/><circle cx="142" cy="143" r="5.8" fill="${halo}" opacity=".26"/><circle cx="142" cy="143" r="${lightTheme ? 3.5 : 3}" fill="#ffffff"${outline}/><circle cx="142" cy="142.3" r="1.2" fill="#ffffff"/></g>`;
    result.description = " A decorative light circles the donut every 14 seconds; position and speed do not encode additional data. Reduced motion shows the complete static chart.";
    return result;
  }
  const maskId = "language-fill-mask";
  if (config.languageLayout === "bars" || config.languageLayout === "compact") {
    const rules2 = "@keyframes language-fill-grow{0%,5%{transform:scaleX(0);opacity:1}45%,87%{transform:scaleX(1);opacity:1}98%{transform:scaleX(1);opacity:0}100%{transform:scaleX(0);opacity:0}}";
    if (config.languageLayout === "bars") {
      result.wrapBar = (svg) => svg.replace("<rect ", '<rect class="language-fill-bar" ');
      result.extra = `<style>${rules2}.language-fill-bar{transform-box:fill-box;transform-origin:left center;animation:language-fill-grow 12s linear infinite}@media(prefers-reduced-motion:reduce){.language-fill-bar{animation:none;transform:none;opacity:1}}</style>`;
      result.description = " Bars grow from zero to their final widths over 4.8 seconds, then hold, fade and restart in a 12-second loop. Labels always show final byte shares, not animation progress. Reduced motion shows the complete static chart.";
    } else {
      result.wrapSector = (svg) => `<g class="language-fill-chart" mask="url(#${maskId})">${svg}</g>`;
      result.extra = `<defs><mask id="${maskId}" maskUnits="userSpaceOnUse" x="24" y="137" width="532" height="18"><rect class="language-fill-sweep" x="24" y="137" width="532" height="18" fill="#ffffff"/></mask></defs><style>${rules2}.language-fill-sweep{transform-origin:24px 137px;animation:language-fill-grow 12s linear infinite}@media(prefers-reduced-motion:reduce){.language-fill-sweep{animation:none;transform:none;opacity:1}.language-fill-chart{mask:none}}</style>`;
      result.description = " The segmented bar reveals from left to right over 4.8 seconds, then holds, fades and restarts in a 12-second loop. Legend percentages always show final byte shares. Reduced motion shows the complete static chart.";
    }
    return result;
  }
  const radius = donut ? 69 : 42;
  const circumference = 2 * Math.PI * radius;
  result.wrapSector = (svg) => `<g class="language-fill-chart" mask="url(#${maskId})">${svg}</g>`;
  const mask = `<defs><mask id="${maskId}" maskUnits="userSpaceOnUse" x="24" y="128" width="230" height="194"><circle class="language-fill-reveal" cx="142" cy="226" r="${radius}" fill="none" stroke="#ffffff" stroke-width="${donut ? 30 : 84}" stroke-dasharray="${circumference} ${circumference}" transform="rotate(-90 142 226)"/></mask></defs>`;
  const rules = [`@keyframes language-fill-reveal{0%,5%{stroke-dashoffset:${circumference};opacity:1}45%,87%{stroke-dashoffset:0;opacity:1}98%{stroke-dashoffset:0;opacity:0}100%{stroke-dashoffset:${circumference};opacity:0}}.language-fill-reveal{animation:language-fill-reveal 12s linear infinite}@keyframes language-fill-hide-static{from,to{opacity:0}}.language-fill-static-number{animation:language-fill-hide-static 12s linear infinite}`];
  if (!donut) {
    rules.push("@media(prefers-reduced-motion:reduce){.language-fill-reveal{animation:none;stroke-dashoffset:0;opacity:1}.language-fill-chart{mask:none}}");
    result.extra = mask + `<style>${rules.join("")}</style>`;
    result.description = " The pie reveals clockwise over 4.8 seconds, then holds, fades and restarts in a 12-second loop. Legend percentages always show final byte shares, not animation progress. Reduced motion shows the complete static chart.";
    return result;
  }
  const numbers = Array.from({ length: 101 }, (_, value) => {
    const start = value === 0 ? 0 : 5 + value * 0.4;
    const end = value === 100 ? 100 : 5 + (value + 1) * 0.4;
    const name = `language-fill-number-${value}`;
    rules.push(`@keyframes ${name}{0%{opacity:${value === 0 ? 1 : 0}}${start ? `${start.toFixed(5)}%{opacity:1}` : ""}${end.toFixed(5)}%{opacity:0}${end < 100 ? "100%{opacity:0}" : ""}}.${name}{animation:${name} 12s step-end infinite}`);
    return `<text class="language-fill-number ${name}" x="142" y="246" fill="#${text}" font-size="22" font-weight="600" text-anchor="middle" opacity="0">${value}%</text>`;
  }).join("");
  rules.push("@media(prefers-reduced-motion:reduce){.language-fill-reveal{animation:none;stroke-dashoffset:0;opacity:1}.language-fill-chart{mask:none}.language-fill-number{display:none;animation:none}.language-fill-static-number{animation:none;opacity:1}}");
  result.center = heading + number.replace("<text ", '<text class="language-fill-static-number" ') + `<g aria-hidden="true">${numbers}</g>`;
  result.extra = mask + `<style>${rules.join("")}</style>`;
  result.description = " The ring reveals clockwise over 4.8 seconds while the center counts from 0% to 100%, then holds the complete chart before restarting in a 12-second loop. The center shows animation progress; the legend always shows actual byte shares. Reduced motion shows the complete static chart.";
  return result;
}

// src/core/render-language-worlds.ts
function label(config, x, y, value, size = 12, weight = 400, anchor = "start") {
  return `<text x="${x}" y="${y}" fill="#${config.colors.text}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}">${escapeSvg(value)}</text>`;
}
function legend(config, shares, color, planetary2) {
  return shares.map((share, index) => {
    const x = planetary2 ? 286 : 24 + index % 2 * 274;
    const y = planetary2 ? 174 + index * 31 : 350 + Math.floor(index / 2) * 27;
    const limit = planetary2 ? 24 : 20;
    const name = [...share.name].length > limit ? `${[...share.name].slice(0, limit - 1).join("")}\u2026` : share.name;
    return `<circle cx="${x + 5}" cy="${y - 4}" r="5" fill="#${color(share.name)}"/>${label(config, x + (planetary2 ? 20 : 19), y, name, 12, 600)}${label(config, planetary2 ? 548 : x + 258, y, `${share.percentage.toFixed(1)}%`, 12, 400, "end")}`;
  }).join("");
}
function planetary(config, shares, color) {
  const total = shares.reduce((sum, share) => sum + share.bytes, 0);
  const animated = config.languageMotion === "animated";
  const { accent, border, text } = config.colors;
  const nodes = [`<circle cx="150" cy="250" r="122" fill="#${accent}" opacity=".035" aria-hidden="true"/>`];
  for (let index = 0; index < 22; index++) nodes.push(`<circle cx="${35 + index * 73 % 230}" cy="${137 + index * 53 % 225}" r="${index % 3 === 0 ? 1.1 : 0.65}" fill="#${text}" opacity=".22" aria-hidden="true"/>`);
  const phases = [24, 145, 258, 69, 194, 317];
  const outerOrbit = Math.min(104, 126 - 27 * Math.sqrt((shares[0]?.bytes ?? 0) / total));
  shares.forEach((_, index) => nodes.push(`<circle cx="150" cy="250" r="${outerOrbit - index * 16}" fill="none" stroke="#${border}" aria-hidden="true"/>`));
  nodes.push(`<g aria-hidden="true"><circle cx="150" cy="250" r="18" fill="#${accent}" opacity=".08"/><circle cx="150" cy="250" r="11" fill="#${accent}" opacity=".15"/><circle cx="150" cy="250" r="7" fill="#${accent}"/></g>`);
  const rules = [];
  shares.forEach((share, index) => {
    const orbit = outerOrbit - index * 16;
    const angle = (phases[index] ?? 0) * Math.PI / 180;
    const x = 150 + orbit * Math.cos(angle), y = 250 + orbit * Math.sin(angle);
    const radius = 27 * Math.sqrt(share.bytes / total);
    const name = `language-planetary-body-${index}`;
    if (animated) rules.push(`.${name}{transform-origin:150px 250px;animation:language-planetary-orbit ${38 + index * 7}s linear infinite}`);
    nodes.push(`<g class="language-planetary-body ${name}" data-planet-bytes="${share.bytes}" data-orbit-radius="${orbit}"><title>${escapeSvg(share.name)}: ${share.percentage.toFixed(1)}%</title><circle cx="${x}" cy="${y}" r="${radius}" fill="#${color(share.name)}"/><circle cx="${x - radius * 0.28}" cy="${y - radius * 0.3}" r="${radius * 0.43}" fill="#ffffff" opacity=".2"/><circle cx="${x}" cy="${y}" r="${radius}" fill="none" stroke="#${text}" stroke-opacity=".16" stroke-width=".7"/></g>`);
  });
  if (animated) nodes.push(`<style>@keyframes language-planetary-orbit{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}${rules.join("")}@media(prefers-reduced-motion:reduce){.language-planetary-body{animation:none;transform:none}}</style>`);
  nodes.push(legend(config, shares, color, true), label(config, 24, 390, "Planet area = byte share \xB7 Orbits and speed are decorative", 10));
  return { svg: nodes.join(""), description: " Planet areas represent repository byte shares. Orbit radii, speed, direction, central star and background stars are decorative. Reduced motion shows the complete static scene." };
}
function ribbonPath(top, bottom, phase) {
  const points = Array.from({ length: 9 }, (_, index) => {
    const angle = phase + index * Math.PI / 2;
    return { x: 24 + index * 66.5, y: 12 * Math.sin(angle), slope: 12 * Math.cos(angle) * 4 * Math.PI / 532 };
  });
  const n = (value) => value.toFixed(3);
  let path = `M24 ${n(top + (points[0]?.y ?? 0))}`;
  for (let index = 1; index < points.length; index++) {
    const a = points[index - 1], b = points[index];
    if (!a || !b) throw new Error("Invalid ribbon geometry.");
    path += `C${n(a.x + 66.5 / 3)} ${n(top + a.y + a.slope * 66.5 / 3)} ${n(b.x - 66.5 / 3)} ${n(top + b.y - b.slope * 66.5 / 3)} ${n(b.x)} ${n(top + b.y)}`;
  }
  path += `L556 ${n(bottom + (points[8]?.y ?? 0))}`;
  for (let index = points.length - 1; index > 0; index--) {
    const a = points[index], b = points[index - 1];
    if (!a || !b) throw new Error("Invalid ribbon geometry.");
    path += `C${n(a.x - 66.5 / 3)} ${n(bottom + a.y - a.slope * 66.5 / 3)} ${n(b.x + 66.5 / 3)} ${n(bottom + b.y + b.slope * 66.5 / 3)} ${n(b.x)} ${n(bottom + b.y)}`;
  }
  return path + "Z";
}
function ribbons(config, shares, color) {
  const total = shares.reduce((sum, share) => sum + share.bytes, 0);
  const animated = config.languageMotion === "animated";
  const bands = (moving, measured) => {
    let offset = 151;
    return shares.map((share, index) => {
      const top = offset;
      const bottom = index === shares.length - 1 ? 305 : top + 154 * share.bytes / total;
      offset = bottom;
      const path = ribbonPath(top, bottom, 0);
      const phases = moving ? [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2, 2 * Math.PI].map((phase) => ribbonPath(top, bottom, phase)) : [];
      const measurement = measured ? ` data-ribbon-bytes="${share.bytes}" data-ribbon-top="${top}" data-ribbon-bottom="${bottom}"` : "";
      return `<path d="${path}" fill="#${color(share.name)}"${measurement}><title>${escapeSvg(share.name)}: ${share.percentage.toFixed(1)}%</title>${moving ? `<animate attributeName="d" values="${phases.join(";")}" dur="12s" repeatCount="indefinite" calcMode="linear" keyTimes="0;.25;.5;.75;1"/>` : ""}</path>`;
    }).join("");
  };
  const chart = animated ? `<g class="language-ribbons-moving">${bands(true, true)}</g><g class="language-ribbons-still" display="none" aria-hidden="true">${bands(false, false)}</g><style>@media(prefers-reduced-motion:reduce){.language-ribbons-moving{display:none}.language-ribbons-still{display:inline}}</style>` : bands(false, true);
  return { svg: chart + legend(config, shares, color, false) + label(config, 24, 328, "Ribbon thickness = byte share \xB7 The wave is decorative", 10), description: " Ribbon thickness represents repository byte shares. A shared traveling wave preserves proportions; movement is decorative, not a history of language usage. Reduced motion shows the complete static scene." };
}
function renderLanguageWorld(config, shares, color) {
  return config.languageLayout === "planetary" ? planetary(config, shares, color) : ribbons(config, shares, color);
}

// src/core/render-languages.ts
var colors = { TypeScript: "3178c6", JavaScript: "f1e05a", Python: "3572a5", Lua: "7070ee", HTML: "e34c26", CSS: "886bd4", Rust: "dea584", Go: "00add8", Other: "8b949e" };
function renderLanguages(config, snapshot, options = {}) {
  if (config.scope !== snapshot.scope || config.username !== snapshot.username || config.show.length !== 1 || config.show[0] !== "languages") throw new Error("Language renderer configuration mismatch.");
  const metric = snapshot.metrics.languages;
  const shares = metric.status === "complete" ? languageShares(metric.value) : [];
  const compact = config.languageLayout === "compact";
  const donut = config.languageLayout === "donut";
  const worldLayout = config.languageLayout === "planetary" || config.languageLayout === "ribbons";
  const world = worldLayout && shares.length ? renderLanguageWorld(config, shares, (name) => colors[name] ?? config.colors.accent) : null;
  const motion = !worldLayout && shares.length ? languageMotion(config) : null;
  const radial = donut || config.languageLayout === "pie";
  const height = shares.length ? worldLayout ? 500 : radial ? 402 : compact ? 246 + Math.ceil(shares.length / 2) * 28 : 218 + shares.length * 39 : 260;
  const { bg, text, accent, border } = config.colors;
  const nodes = [];
  const label2 = (x, y, value, size = 12, color = text, weight = 400) => {
    nodes.push(`<text x="${x}" y="${y}" fill="#${color}" font-size="${size}" font-weight="${weight}">${escapeSvg(value)}</text>`);
  };
  const scope = config.scope === "profile" ? "GitHub profile" : "Selected repositories";
  const title = config.title === "GitHub profile" || config.title === "Selected repositories" ? "Repository languages" : config.title;
  nodes.push(`<rect x=".5" y=".5" width="579" height="${height - 1}" rx="16" fill="#${bg}" stroke="#${border}"/>`);
  label2(24, 37, [...title].length > 26 ? `${[...title].slice(0, 25).join("")}\u2026` : title, 20, text, 600);
  label2(24, 62, `@${config.username}`, 13);
  label2(24, 89, scope, 12, accent, 600);
  label2(24, 110, "Current language bytes \xB7 Forks excluded");
  if (world) nodes.push(world.svg);
  if (compact && shares.length) {
    const total = shares.reduce((sum, item) => sum + item.bytes, 0);
    let offset = 0;
    shares.forEach((item, index) => {
      const start = offset;
      offset = index === shares.length - 1 ? 532 : offset + 532 * item.bytes / total;
      const end = offset;
      const left = index === 0;
      const right = index === shares.length - 1;
      const radius = Math.min(9, (end - start) / 2);
      const path = `M${start + (left ? radius : 0)} 0H${end - (right ? radius : 0)}${right ? `Q${end} 0 ${end} 9Q${end} 18 ${end - radius} 18` : "V18"}H${start + (left ? radius : 0)}${left ? `Q${start} 18 ${start} 9Q${start} 0 ${start + radius} 0` : "V0"}Z`;
      const segment = `<path transform="translate(24 137)" d="${path}" fill="#${colors[item.name] ?? accent}"><title>${escapeSvg(item.name)}: ${item.percentage.toFixed(1)}%</title></path>`;
      nodes.push(motion ? motion.wrapSector(segment) : segment);
    });
    shares.forEach((item, index) => {
      const x = 24 + index % 2 * 274;
      const y = 185 + Math.floor(index / 2) * 28;
      nodes.push(`<circle cx="${x + 5}" cy="${y - 4}" r="5" fill="#${colors[item.name] ?? accent}"/>`);
      const name = [...item.name].length > 20 ? `${[...item.name].slice(0, 19).join("")}\u2026` : item.name;
      label2(x + 19, y, name, 12, text, 600);
      nodes.push(`<text x="${x + 258}" y="${y}" fill="#${text}" font-size="12" text-anchor="end">${item.percentage.toFixed(1)}%</text>`);
    });
  }
  if (radial && shares.length) {
    const total = shares.reduce((sum, item) => sum + item.bytes, 0);
    const point = (angle, radius) => `${142 + radius * Math.cos(angle)} ${226 + radius * Math.sin(angle)}`;
    let bytes = 0;
    shares.forEach((item, index) => {
      const start = -Math.PI / 2 + 2 * Math.PI * bytes / total;
      bytes += item.bytes;
      const end = index === shares.length - 1 ? 3 * Math.PI / 2 : -Math.PI / 2 + 2 * Math.PI * bytes / total;
      const large = end - start > Math.PI ? 1 : 0;
      let path = shares.length === 1 ? "M142 143A83 83 0 1 1 142 309A83 83 0 1 1 142 143ZM142 171A55 55 0 1 1 142 281A55 55 0 1 1 142 171Z" : `M${point(start, 83)}A83 83 0 ${large} 1 ${point(end, 83)}L${point(end, 55)}A55 55 0 ${large} 0 ${point(start, 55)}Z`;
      if (!donut) path = shares.length === 1 ? "M142 143A83 83 0 1 1 142 309A83 83 0 1 1 142 143Z" : `M142 226L${point(start, 83)}A83 83 0 ${large} 1 ${point(end, 83)}Z`;
      const sector = `<path d="${path}" fill="#${colors[item.name] ?? accent}" fill-rule="evenodd"><title>${escapeSvg(item.name)}: ${item.percentage.toFixed(1)}%</title></path>`;
      nodes.push(motion ? motion.wrapSector(sector) : sector);
      const y = 154 + index * 27;
      nodes.push(`<circle cx="269" cy="${y - 4}" r="5" fill="#${colors[item.name] ?? accent}"/>`);
      const name = [...item.name].length > 24 ? `${[...item.name].slice(0, 23).join("")}\u2026` : item.name;
      label2(283, y, name, 12, text, 600);
      nodes.push(`<text x="548" y="${y}" fill="#${text}" font-size="12" text-anchor="end">${item.percentage.toFixed(1)}%</text>`);
    });
    if (motion) nodes.push(motion.center);
  }
  if (!compact && !radial && !worldLayout) shares.forEach((item, index) => {
    const y = 139 + index * 39;
    label2(24, y, [...item.name].length > 30 ? `${[...item.name].slice(0, 29).join("")}\u2026` : item.name, 12, text, 600);
    label2(500, y, `${item.percentage.toFixed(1)}%`, 12);
    nodes.push(`<rect x="24" y="${y + 9}" width="532" height="7" rx="3" fill="#${border}"/>`);
    if (item.percentage > 0) {
      const bar = `<rect x="24" y="${y + 9}" width="${(532 * item.percentage / 100).toFixed(2)}" height="7" rx="3" fill="#${colors[item.name] ?? accent}"/>`;
      nodes.push(motion ? motion.wrapBar(bar) : bar);
    }
  });
  if (motion) nodes.push(motion.extra);
  if (!shares.length) label2(24, 145, metric.status === "complete" ? "No language bytes after filters" : "Language percentages unavailable");
  const footer = height - 60;
  nodes.push(`<path d="M24 ${footer - 16}H556" stroke="#${border}"/>`);
  label2(24, footer, metric.provenance ? `Observed ${metric.provenance.observedAt.slice(0, 10)} \xB7 ${metric.provenance.observedAt.slice(11, 16)} UTC` : "No complete data available", 10);
  label2(24, footer + 18, "Bytes describe repositories, not time or personal authorship.", 10);
  const privateNote = snapshot.visibility === "private-authorized" ? "Private data enabled" : "";
  label2(24, footer + 37, [options.demo ? "Sample data" : "Gitography", privateNote, metric.status !== "complete" ? "Incomplete data" : null].filter(Boolean).join(" \xB7 "), 10, accent, 600);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="580" height="${height}" viewBox="0 0 580 ${height}" role="img" aria-labelledby="title description"><title id="title">${escapeSvg(title)}</title><desc id="description">${escapeSvg(`${scope}. Current repository language bytes. Forks excluded. ${privateNote} ${shares.map((item) => `${item.name}: ${item.percentage.toFixed(1)}%`).join(". ")} ${metric.status === "complete" ? "" : "Percentages unavailable because collection is incomplete."}${motion?.description ?? world?.description ?? ""}`)}</desc><g font-family="Segoe UI, Arial, sans-serif">${nodes.join("")}</g></svg>`;
}

// src/core/render-activity-motion.ts
function renderActivityPulse(config, cells) {
  if (config.activityMotion === "static" || !cells.some((cell) => cell.count > 0)) return "";
  const { accent, text } = config.colors;
  const active = cells.filter((cell) => cell.count > 0);
  const max = Math.max(...active.map((cell) => cell.count), 1);
  const flashes = active.map((cell) => {
    const delay = ((cell.x - 24) / 530 * 8).toFixed(4);
    const strength = (0.35 + 0.65 * cell.count / max).toFixed(4);
    return `<g opacity="${strength}"><rect class="gitography-pulse-day" x="${cell.x}" y="${cell.y}" width="8" height="9" rx="2" fill="#${accent}" opacity="0" style="animation-delay:${delay}s"/><rect class="gitography-pulse-day" x="${cell.x + 2}" y="${cell.y + 2}" width="4" height="5" rx="1" fill="#${text}" opacity="0" style="animation-delay:${delay}s"/></g>`;
  }).join("");
  const trail = Array.from({ length: 10 }, (_, index) => `<path d="M${-index * 3} 147v87" stroke="#${accent}" stroke-width="3" opacity="${((10 - index) / 100).toFixed(2)}"/>`).join("");
  return `<style>@keyframes gitography-pulse-day{0%,18%,100%{opacity:0}2%{opacity:1}6%{opacity:.55}}@keyframes gitography-pulse-beam{0%{transform:translateX(24px);opacity:0}2%{opacity:.7}66.6667%{transform:translateX(554px);opacity:.7}70%,100%{transform:translateX(554px);opacity:0}}.gitography-pulse-day{animation:gitography-pulse-day 12s linear infinite}.gitography-pulse-beam{animation:gitography-pulse-beam 12s linear infinite}@media(prefers-reduced-motion:reduce){.gitography-pulse-motion{display:none}.gitography-pulse-day,.gitography-pulse-beam{animation:none}}</style><g class="gitography-pulse-motion" aria-hidden="true">${flashes}<g class="gitography-pulse-beam" opacity="0">${trail}<path d="M0 147v87" stroke="#${accent}" stroke-width="1"/></g></g>`;
}

// src/core/render-activity-firefly.ts
var duration = "40s";
var time = (value) => value.toFixed(5);
function renderActivityFirefly(config, cells) {
  if (config.activityMotion === "static") return "";
  const active = cells.filter((cell) => cell.count > 0).sort((a, b) => a.x - b.x || (Math.round((a.x - 24) / 10) % 2 ? b.y - a.y : a.y - b.y));
  const first = active[0];
  if (!first) return "";
  let length = 0;
  const visits = active.map((cell, index) => {
    const previous = active[index - 1];
    if (previous) length += Math.hypot(cell.x - previous.x, cell.y - previous.y);
    return { ...cell, distance: length };
  });
  const path = visits.map((cell, index) => `${index ? "L" : "M"}${cell.x + 4} ${cell.y + 4.5}`).join(" ");
  const { accent, text } = config.colors;
  const max = Math.max(...active.map((cell) => cell.count), 1);
  const afterglow = visits.map((cell) => {
    const arrival = 0.06 + (length ? cell.distance / length : 0) * 0.8;
    const rest = (0.12 + cell.count / max * 0.35).toFixed(4);
    const times = `0;${time(arrival - 0.012)};${time(arrival)};${time(arrival + 0.025)};.94;1`;
    return `<g data-activity-visit="${cell.date}"><rect x="${cell.x - 1}" y="${cell.y - 1}" width="10" height="11" rx="3" fill="#${accent}" opacity="0"><animate attributeName="opacity" values="0;0;.8;.08;.08;0" keyTimes="${times}" dur="${duration}" repeatCount="indefinite"/></rect><rect x="${cell.x + 1}" y="${cell.y + 1}" width="6" height="7" rx="2" fill="#${text}" opacity="0"><animate attributeName="opacity" values="0;0;.85;${rest};${rest};0" keyTimes="${times}" dur="${duration}" repeatCount="indefinite"/></rect></g>`;
  }).join("");
  const route = length ? `<path d="${path}" fill="none" stroke="#${accent}" stroke-width=".6" stroke-linejoin="round" opacity=".22" stroke-dasharray="${length}" stroke-dashoffset="${length}"><animate attributeName="stroke-dashoffset" values="${length};${length};0;0;${length}" keyTimes="0;.06;.86;.94;1" dur="${duration}" repeatCount="indefinite"/></path>` : "";
  const flight = length ? `<animateMotion path="${path}" rotate="auto" keyPoints="0;0;1;1" keyTimes="0;.06;.86;1" calcMode="linear" dur="${duration}" repeatCount="indefinite"/>` : "";
  const anchor = length ? "" : ` transform="translate(${first.x + 4} ${first.y + 4.5})"`;
  return `<style>@media(prefers-reduced-motion:reduce){.gitography-firefly-motion{display:none}}</style><g class="gitography-firefly-motion" aria-hidden="true">${afterglow}${route}<g${anchor}><g opacity="0"><animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;.03;.9;.95;1" dur="${duration}" repeatCount="indefinite"/>${flight}<circle r="10" fill="#${accent}" opacity=".05"/><circle r="7" fill="#${accent}" opacity=".12"/><circle r="4.5" fill="#${accent}" opacity=".24"/><g><animateTransform attributeName="transform" type="scale" values="1 .45;1 1;1 .45" dur=".12s" repeatCount="indefinite"/><ellipse cx="-1.5" cy="-2.4" rx="2.8" ry="1.5" transform="rotate(28)" fill="#${text}" opacity=".7"/><ellipse cx="-1.5" cy="2.4" rx="2.8" ry="1.5" transform="rotate(-28)" fill="#${text}" opacity=".7"/></g><ellipse rx="2.7" ry="1.8" fill="#${accent}"/><circle cx="1.7" r="1.3" fill="#${text}"/></g></g></g>`;
}

// src/core/activity-weeks.ts
function activityWeeks(calendar) {
  const first = calendar.days[0];
  if (!first) return [];
  const offset = (/* @__PURE__ */ new Date(`${first.date}T00:00:00Z`)).getUTCDay();
  const weeks = [];
  calendar.days.forEach((day, index) => {
    const column = Math.floor((index + offset) / 7);
    let week = weeks.at(-1);
    if (!week || week.index !== column) {
      week = { index: column, days: [], total: 0 };
      weeks.push(week);
    }
    week.days.push({ ...day });
    week.total += day.count;
  });
  return weeks;
}

// src/core/render-activity-garden.ts
function renderActivityGarden(config, calendar, unit) {
  const weeks = activityWeeks(calendar);
  const max = Math.max(...weeks.map((week) => week.total), 1);
  const animated = config.activityMotion === "animated" && calendar.total > 0;
  const dark = config.theme === "github-dark";
  const stem = dark ? "76b994" : "397849";
  const leaf = dark ? "4a997c" : "4b8c5f";
  const { accent, border, text } = config.colors;
  const keyframes = [];
  const plants = weeks.map((week) => {
    const from = week.days[0]?.date ?? "";
    const to = week.days.at(-1)?.date ?? "";
    const last = week === weeks.at(-1);
    const ground = `<ellipse cy="2" rx="3" ry="1.3" fill="#${border}"/>${last ? `<ellipse cy="2" rx="4" ry="2.3" fill="none" stroke="#${accent}" stroke-width=".7"/>` : ""}`;
    const title = `${from} \u2013 ${to}: ${formatCount(week.total)} ${unit}${last ? " (includes partial today)" : ""}`;
    const wrapper = `<g data-week-start="${from}" data-week-end="${to}" data-week-total="${week.total}" transform="translate(${28 + week.index * 10} 233)"><title>${escapeSvg(title)}</title>${ground}`;
    if (!week.total) return `${wrapper}</g>`;
    const ratio = week.total / max;
    const height = 14 + ratio * 64;
    const bend = (week.index % 3 - 1) * 1.2;
    const bloom = ratio >= 0.65;
    const petal = ratio >= 0.85 ? dark ? "f4d47c" : "9c6a14" : week.index % 3 === 0 ? accent : text;
    const begin = 3 + week.index / 52 * 57;
    if (animated) {
      keyframes.push(`@keyframes gitography-garden-grow-${week.index}{0%,${begin.toFixed(3)}%{transform:scale(1,.015)}${(begin + 5.5).toFixed(3)}%{transform:scale(1,1.035)}${(begin + 8).toFixed(3)}%,83%{transform:scale(1,1)}94%,100%{transform:scale(1,.015)}}`);
      if (bloom) keyframes.push(`@keyframes gitography-garden-flower-${week.index}{0%,${(begin + 4.5).toFixed(3)}%{opacity:0}${(begin + 8.5).toFixed(3)}%,83%{opacity:1}94%,100%{opacity:0}}`);
    }
    const leaves = [0.3, 0.55, ...height > 60 ? [0.74] : []].map((fraction, index) => {
      const side = (week.index + index) % 2 ? 1 : -1;
      const y = -height * fraction;
      return `<path d="M0 ${y} Q${side * 7} ${y - 9} ${side * 5} ${y - 3} Q${side * 3} ${y + 1} 0 ${y}" fill="#${index % 2 ? stem : leaf}"/>`;
    }).join("");
    const petals = Array.from({ length: 5 }, (_, index) => `<ellipse cy="-2.5" rx="1.5" ry="2.5" fill="#${petal}" transform="rotate(${index * 72})"/>`).join("");
    const flower = bloom ? `<g transform="translate(${bend} ${-height})"><g${animated ? ` class="gitography-garden-flower" style="animation-name:gitography-garden-flower-${week.index}"` : ""}>${petals}<circle r="1.3" fill="#${accent}"/></g></g>` : `<path d="M${bend} ${-height}q-4 -6 -5 -3q-1 4 5 3q4 -7 6 -4q1 4 -6 4" fill="#${stem}"/>`;
    return `${wrapper}<g data-plant="true"${animated ? ` class="gitography-garden-growth" style="animation-name:gitography-garden-grow-${week.index}"` : ""}><path d="M0 0 Q${-bend} ${-height * 0.48} ${bend} ${-height}" fill="none" stroke="#${stem}" stroke-width="1.1" stroke-linecap="round"/>${leaves}${flower}</g></g>`;
  }).join("");
  const style = animated ? `<style>${keyframes.join("")}.gitography-garden-growth,.gitography-garden-flower{animation-duration:18s;animation-timing-function:linear;animation-iteration-count:infinite;transform-origin:0 0}@media(prefers-reduced-motion:reduce){.gitography-garden-growth,.gitography-garden-flower{animation:none!important}}</style>` : "";
  const empty = calendar.total === 0 ? `<text x="24" y="187" fill="#${text}" font-size="12">No activity in this period</text>` : "";
  return `${style}<path d="M24 236H556" stroke="#${border}"/>${plants}${empty}`;
}

// src/core/render-activity-city.ts
function renderActivityCity(config, calendar, unit) {
  const weeks = activityWeeks(calendar);
  const max = Math.max(...weeks.map((week) => week.total), 1);
  const animated = config.activityMotion === "animated" && calendar.total > 0;
  const dark = config.theme === "github-dark";
  const { accent, border, text } = config.colors;
  const building = dark ? "354052" : "bdc8d6";
  const warm = dark ? "f5cb83" : "80580e";
  const keyframes = [];
  const buildings = weeks.map((week) => {
    const from = week.days[0]?.date ?? "";
    const to = week.days.at(-1)?.date ?? "";
    const last = week === weeks.at(-1);
    const marker = last ? `<rect x="-.5" y="1" width="8.5" height="2.5" rx="1" fill="none" stroke="#${accent}" stroke-width=".6"/>` : "";
    const title = `${from} \u2013 ${to}: ${formatCount(week.total)} ${unit}${last ? " (includes partial today)" : ""}`;
    const wrapper = `<g data-week-start="${from}" data-week-end="${to}" data-week-total="${week.total}" transform="translate(${24 + week.index * 10} 222)"><title>${escapeSvg(title)}</title>${marker}`;
    if (!week.total) return `${wrapper}</g>`;
    const height = 14 + week.total / max * 50;
    const rows = Math.max(2, Math.floor((height - 5) / 6));
    const begin = 2.5 + week.index / 52 * 56;
    if (animated) keyframes.push(`@keyframes gitography-city-rise-${week.index}{0%,${begin.toFixed(3)}%{transform:scale(1,.015)}${(begin + 8).toFixed(3)}%,86%{transform:scale(1,1)}98%,100%{transform:scale(1,.015)}}`);
    const windows = Array.from({ length: rows * 2 }, (_, index) => {
      const row = Math.floor(index / 2);
      const day = week.days[row % week.days.length];
      const lit = day && day.count > 0 && (index * 7 + week.index * 11) % 10 < 3 + Math.min(day.count, 7);
      const on = Math.min(82, begin + 7 + row / rows * 9 + index % 2 * 1.4);
      if (animated && lit) keyframes.push(`@keyframes gitography-city-window-${week.index}-${index}{0%,${on.toFixed(3)}%{opacity:.12}${(on + 2.5).toFixed(3)}%,86%{opacity:1}98%,100%{opacity:.12}}`);
      return `<rect x="${index % 2 ? 4.6 : 1.5}" y="${-height + 4 + row * 6}" width="1.4" height="2.2" rx=".3" fill="#${lit ? week.index % 6 === 0 ? accent : warm : border}" opacity="${lit ? 1 : 0.65}"${animated && lit ? ` class="gitography-city-window" style="animation-name:gitography-city-window-${week.index}-${index}"` : ""}/>`;
    }).join("");
    const roof = week.index % 7 === 0 ? `<path d="M2 ${-height}v-4h3.5v4" fill="#${building}"/><path d="M3.75 ${-height - 4}v-5" stroke="#${text}" stroke-width=".5"/><circle cx="3.75" cy="${-height - 9}" r=".65" fill="#${accent}"/>` : week.index % 4 === 0 ? `<path d="M0 ${-height}l3.75-4 3.75 4" fill="#${building}"/>` : "";
    return `${wrapper}<g data-building-height="${height}"${animated ? ` class="gitography-city-building" style="animation-name:gitography-city-rise-${week.index}"` : ""}><rect y="${-height}" width="7.5" height="${height}" rx=".6" fill="#${building}" stroke="#${text}" stroke-opacity=".35" stroke-width=".4"/>${roof}${windows}</g></g>`;
  }).join("");
  const stars = Array.from({ length: 20 }, (_, index) => `<circle cx="${38 + index * 79 % 493}" cy="${153 + index * 17 % 35}" r=".45" fill="#${text}" opacity=".18"/>`).join("");
  const backdrop = calendar.total ? Array.from({ length: 23 }, (_, index) => {
    const height = 8 + index * 13 % 22;
    return `<rect x="${26 + index * 23}" y="${222 - height}" width="19" height="${height}" fill="#${border}" opacity=".23"/>`;
  }).join("") : "";
  const cars = calendar.total ? `<g aria-hidden="true"><g transform="translate(100 0)"><g${animated ? ' class="gitography-city-car-forward"' : ""}><rect y="228" width="7" height="2.2" rx="1" fill="#${text}"/><circle cx="7" cy="229" r=".7" fill="#${warm}"/></g></g><g transform="translate(440 0)"><g${animated ? ' class="gitography-city-car-backward"' : ""}><rect y="234" width="7" height="2.2" rx="1" fill="#${accent}"/><circle cy="235" r=".7" fill="#${warm}"/></g></g></g>` : "";
  const style = animated ? `<style>${keyframes.join("")}.gitography-city-building,.gitography-city-window{animation-duration:20s;animation-timing-function:linear;animation-iteration-count:infinite;transform-origin:0 0}@keyframes gitography-city-car-forward{from{transform:translateX(-70px)}to{transform:translateX(440px)}}@keyframes gitography-city-car-backward{from{transform:translateX(100px)}to{transform:translateX(-410px)}}.gitography-city-car-forward{animation:gitography-city-car-forward 14s linear infinite}.gitography-city-car-backward{animation:gitography-city-car-backward 19s linear infinite}@media(prefers-reduced-motion:reduce){.gitography-city-building,.gitography-city-window,.gitography-city-car-forward,.gitography-city-car-backward{animation:none!important}}</style>` : "";
  const empty = calendar.total === 0 ? `<text x="24" y="187" fill="#${text}" font-size="12">No activity in this period</text>` : "";
  return `${style}<rect x="24" y="147" width="532" height="92" rx="5" fill="#${border}" opacity=".12"/><g aria-hidden="true">${stars}<path d="M532 153a5 5 0 1 0 4 8a5 5 0 0 1-4-8" fill="#${warm}" opacity=".65"/>${backdrop}</g>${buildings}<path d="M24 226H556" stroke="#${border}"/><path d="M24 232H556" stroke="#${border}" stroke-width=".6" stroke-dasharray="7 11"/>${cars}${empty}`;
}

// src/core/render-activity-constellation.ts
var rounded = (value) => Number(value.toFixed(2));
var noise = (index, channel) => {
  const value = Math.sin(index * 12.9898 + channel * 78.233) * 43758.5453;
  return value - Math.floor(value);
};
function renderActivityConstellation(config, calendar, unit) {
  const { accent, border, text } = config.colors;
  const animated = config.activityMotion === "animated" && calendar.total > 0;
  const max = Math.max(...calendar.days.map((day) => day.count), 1);
  const indices = new Map(calendar.days.map((day, index) => [day.date, index]));
  const stars = [];
  for (const week of activityWeeks(calendar)) {
    const active = week.days.filter((day) => day.count > 0);
    const strongest = active.reduce((best, day) => !best || day.count > best.count ? day : best, void 0);
    const hubY = 190 + Math.sin(week.index * 0.175 - 0.6) * 16 + Math.sin(week.index * 0.47) * 6;
    for (const day of active) {
      const index = indices.get(day.date) ?? 0;
      const hub = day === strongest;
      stars.push({
        ...day,
        index,
        week: week.index,
        hub,
        x: rounded(hub ? 28 + week.index * 10 : Math.max(28, Math.min(548, 28 + week.index * 10 + (noise(index, 1) - 0.5) * 7))),
        y: rounded(hub ? hubY : Math.max(154, Math.min(226, hubY + (noise(index, 2) - 0.5) * 28)))
      });
    }
  }
  const hubs = stars.filter((star) => star.hub);
  const trace = hubs.map((star, index) => `${index ? "L" : "M"}${star.x} ${star.y}`).join(" ");
  const length = hubs.reduce((sum, star, index) => {
    const previous = hubs[index - 1];
    return previous ? sum + Math.hypot(star.x - previous.x, star.y - previous.y) : sum;
  }, 0);
  const keyframes = [];
  const nodes = stars.map((star) => {
    const begin = 2.5 + star.index / 364 * 66;
    if (animated) keyframes.push(`@keyframes gitography-constellation-star-${star.index}{0%,${begin.toFixed(3)}%{opacity:0}${(begin + 4).toFixed(3)}%,86%{opacity:1}95%,100%{opacity:0}}`);
    const strength = star.count / max;
    const radius = rounded(0.65 + strength * 0.95);
    const color = strength >= 0.75 ? config.theme === "github-dark" ? "f2dda4" : "806018" : star.hub ? text : accent;
    const today = star.index === calendar.days.length - 1;
    const sparkle = strength >= 0.75 ? `<path d="M${star.x - 2.5} ${star.y}h5M${star.x} ${star.y - 2.5}v5" stroke="#${color}" stroke-width=".45" opacity=".55"/>` : "";
    return `<g data-date="${star.date}" data-star-count="${star.count}" data-week="${star.week}"${star.hub ? ' data-week-highlight="true"' : ""}${animated ? ` class="gitography-constellation-star" style="animation-name:gitography-constellation-star-${star.index}"` : ""}><title>${escapeSvg(`${star.date}: ${formatCount(star.count)} ${unit}${today ? " (partial day)" : ""}`)}</title><circle cx="${star.x}" cy="${star.y}" r="${radius * 3}" fill="#${accent}" opacity=".08"/>${sparkle}<circle cx="${star.x}" cy="${star.y}" r="${radius}" fill="#${color}" fill-opacity="${rounded(0.4 + strength * 0.6)}"/><circle cx="${star.x}" cy="${star.y}" r=".35" fill="#${text}"/>${today ? `<circle cx="${star.x}" cy="${star.y}" r="${radius + 1.8}" fill="none" stroke="#${accent}" stroke-width=".6"/>` : ""}</g>`;
  }).join("");
  const branches = hubs.map((hub) => stars.filter((star) => star.week === hub.week && !star.hub).sort((a, b) => b.count - a.count || a.index - b.index).slice(0, 2).map((star) => `<g${animated ? ` class="gitography-constellation-star" style="animation-name:gitography-constellation-star-${Math.max(star.index, hub.index)}"` : ""}><path d="M${hub.x} ${hub.y}L${star.x} ${star.y}" stroke="#${accent}" stroke-width=".45" opacity=".25"/></g>`).join("")).join("");
  const route = length ? `<path class="gitography-constellation-trace" d="${trace}" fill="none" stroke="#${accent}" stroke-width=".7" stroke-linejoin="round" opacity=".4" stroke-dasharray="${length}" stroke-dashoffset="0"/>` : "";
  const light = animated && length ? `<g class="gitography-constellation-light" aria-hidden="true" opacity="0"><animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;.035;.86;.95;1" dur="22s" repeatCount="indefinite"/><animateMotion path="${trace}" keyPoints="0;0;1;1" keyTimes="0;.03;.73;1" calcMode="linear" dur="22s" repeatCount="indefinite"/><circle r="6" fill="#${accent}" opacity=".1"/><circle r="3" fill="#${accent}" opacity=".3"/><circle r="1.3" fill="#${text}"/></g>` : "";
  const style = animated ? `<style>${keyframes.join("")}@keyframes gitography-constellation-trace{0%,3%{stroke-dashoffset:${length};opacity:0}4%{opacity:.4}73%,86%{stroke-dashoffset:0;opacity:.4}95%,100%{stroke-dashoffset:0;opacity:0}}.gitography-constellation-star,.gitography-constellation-trace{animation-duration:22s;animation-timing-function:linear;animation-iteration-count:infinite}.gitography-constellation-trace{animation-name:gitography-constellation-trace}@media(prefers-reduced-motion:reduce){.gitography-constellation-star,.gitography-constellation-trace{animation:none!important}.gitography-constellation-light{display:none}}</style>` : "";
  const dust = calendar.total ? Array.from({ length: 28 }, (_, index) => `<circle cx="${rounded(30 + noise(index, 3) * 518)}" cy="${rounded(152 + noise(index, 4) * 79)}" r=".4" fill="#${text}" opacity=".14"/>`).join("") : "";
  const empty = calendar.total === 0 ? `<text x="24" y="187" fill="#${text}" font-size="12">No activity in this period</text>` : "";
  return `${style}<rect x="24" y="147" width="532" height="92" rx="5" fill="#${border}" opacity=".12"/><g aria-hidden="true">${dust}${route}${branches}</g>${nodes}${light}${empty}`;
}

// src/core/render-calendar.ts
function renderCalendar(config, snapshot, options = {}) {
  if (config.scope !== snapshot.scope || config.username !== snapshot.username || config.show.length !== 1 || config.show[0] !== "activity" || snapshot.activityDefinition !== (config.scope === "profile" ? "github-profile-contributions" : "selected-repository-activity")) throw new Error("Calendar configuration mismatch.");
  const metric = snapshot.metrics.activity;
  const complete = metric.status === "complete";
  const calendar = complete ? calendarValue(snapshot.period, Object.fromEntries(metric.value.days.map((day) => [day.date, day.count]))) : null;
  if (calendar && metric.status === "complete" && calendar.total !== metric.value.total) throw new Error("Calendar total mismatch.");
  const { bg, text, accent, border } = config.colors;
  const scope = config.scope === "profile" ? "GitHub profile" : "Selected repositories";
  const unit = config.scope === "profile" ? "contributions" : "repository events";
  const garden = config.activityStyle === "garden";
  const city = config.activityStyle === "city";
  const weekly = garden || city;
  const constellation = config.activityStyle === "constellation";
  const titles = { calendar: "Activity calendar", pulse: "Activity pulse", firefly: "Activity firefly", garden: "Activity garden", city: "Activity city", constellation: "Activity constellation" };
  const title = ["GitHub profile", "Selected repositories"].includes(config.title) ? titles[config.activityStyle] : config.title;
  const nodes = [];
  const label2 = (x, y, value, size = 12, color = text, weight = 400) => {
    nodes.push(`<text x="${x}" y="${y}" fill="#${color}" font-size="${size}" font-weight="${weight}">${escapeSvg(value)}</text>`);
  };
  nodes.push(`<rect x=".5" y=".5" width="579" height="349" rx="16" fill="#${bg}" stroke="#${border}"/>`);
  label2(24, 37, [...title].length > 26 ? `${[...title].slice(0, 25).join("")}\u2026` : title, 20, text, 600);
  label2(24, 62, `@${config.username}`, 13);
  label2(24, 89, scope, 12, accent, 600);
  label2(24, 110, `${snapshot.period.dates[0]} \u2013 ${snapshot.period.dates.at(-1)} \xB7 UTC`);
  if (calendar) {
    const max = Math.max(...calendar.days.map((day) => day.count), 1);
    const offset = (/* @__PURE__ */ new Date(`${calendar.days[0]?.date}T00:00:00Z`)).getUTCDay();
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const cells = [];
    calendar.days.forEach((day, index) => {
      const slot = index + offset;
      const x = 24 + Math.floor(slot / 7) * 10;
      const y = 150 + slot % 7 * 12;
      cells.push({ x, y, count: day.count, date: day.date });
      if (day.date.slice(8) === "01") label2(x, 139, months[Number(day.date.slice(5, 7)) - 1] ?? "", 10);
      const opacity = day.count === 0 ? 0.5 : Math.ceil(day.count / max * 4) / 4;
      const today = index === calendar.days.length - 1;
      if (!weekly && !constellation) nodes.push(`<rect data-date="${day.date}" x="${x}" y="${y}" width="8" height="9" rx="2" fill="#${day.count ? accent : border}" fill-opacity="${opacity}"${today ? ` stroke="#${accent}" stroke-width="1"` : ""}><title>${day.date}: ${day.count} ${unit}${today ? " (partial day)" : ""}</title></rect>`);
    });
    if (config.activityStyle === "pulse") nodes.push(renderActivityPulse(config, cells));
    if (config.activityStyle === "firefly") nodes.push(renderActivityFirefly(config, cells));
    if (garden) nodes.push(renderActivityGarden(config, calendar, unit));
    if (city) nodes.push(renderActivityCity(config, calendar, unit));
    if (constellation) nodes.push(renderActivityConstellation(config, calendar, unit));
    label2(24, 254, `${formatCount(calendar.total)} ${unit} \xB7 365 dates`, 12, text, 600);
    if (garden) label2(390, 254, "One plant per active week", 10);
    else if (city) label2(375, 254, "One building per active week", 10);
    else if (constellation) label2(395, 254, "One star per active day", 10);
    else {
      label2(360, 254, "Less", 10);
      for (let i = 0; i < 5; i++) nodes.push(`<rect x="${389 + i * 12}" y="245" width="8" height="9" rx="2" fill="#${i ? accent : border}" fill-opacity="${i ? i / 4 : 0.5}"/>`);
      label2(454, 254, "More", 10);
    }
  } else label2(24, 187, `${garden ? "Garden" : city ? "City" : constellation ? "Constellation" : "Calendar"} unavailable \xB7 incomplete collection`);
  nodes.push(`<path d="M24 270H556" stroke="#${border}"/>`);
  label2(24, 289, weekly ? "Today is partial \xB7 outlined ground marks the last week" : constellation ? "Today is partial \xB7 outlined star when active" : "Today is partial \xB7 outlined cell", 10);
  label2(24, 307, config.scope === "profile" ? snapshot.visibility === "private-authorized" ? "Authorized profile calendar; repository events are not added." : "Includes anonymous counts already shared on the profile." : "Default-branch commits + PRs and issues opened.", 10);
  const observed = metric.provenance?.observedAt;
  const privateNote = snapshot.visibility === "private-authorized" ? "Private data enabled" : "";
  const visualDescription = config.activityStyle === "pulse" ? "One cell per UTC date. Light pulses are decorative; cell intensity represents daily activity. " : config.activityStyle === "firefly" ? "One cell per UTC date. A decorative firefly visits active days by week, alternating down and up. Its route is not a chronological replay; cell intensity represents daily activity. " : garden ? "One plant per active Sunday-start week. Plant height and flowers reflect weekly totals relative to the busiest week. Boundary weeks include only dates within the period. Not a daily heatmap. " : city ? "One building per active Sunday-start week. Height reflects weekly totals relative to the busiest week. Boundary weeks include only dates within the period. Windows, background buildings, moon, and cars are decorative. Not a daily heatmap. " : constellation ? "One star per active UTC date. Size and brightness reflect daily activity relative to the busiest day. Lines link weekly highlights, not repository relationships. Star positions, background dust, and traveling light are decorative. " : "";
  label2(24, 331, `${privateNote || (options.demo ? "Sample data" : "Gitography")}${observed ? ` \xB7 Observed ${observed.slice(0, 10)} ${observed.slice(11, 16)} UTC` : " \xB7 No complete data"}`, 10, accent, 600);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="580" height="350" viewBox="0 0 580 350" role="img" aria-labelledby="title description"><title id="title">${escapeSvg(title)}</title><desc id="description">${escapeSvg(`${scope}. 365 UTC dates, today partial. ${privateNote} ${calendar ? `${calendar.total} ${unit}.` : "Incomplete data; no calendar shown."} ${visualDescription}${options.demo ? "Fictional sample data." : ""}`)}</desc><g font-family="Segoe UI, Arial, sans-serif">${nodes.join("")}</g></svg>`;
}

// src/core/render-streaks.ts
function renderStreaks(config, snapshot, options = {}) {
  if (config.scope !== snapshot.scope || config.username !== snapshot.username || config.show.length !== 1 || config.show[0] !== "streaks" || snapshot.activityDefinition !== (config.scope === "profile" ? "github-profile-contributions" : "selected-repository-activity")) throw new Error("Streak configuration mismatch.");
  const historical = config.streakPeriod === "all-time";
  const history = historical && snapshot.metrics.activityHistory?.status === "complete" ? snapshot.metrics.activityHistory.value : null;
  if (historical && config.scope !== "profile" || history && history.to !== snapshot.period.to) throw new Error("Historical activity period mismatch.");
  const calendar = snapshot.metrics.activity;
  const stats = calendar.status === "complete" ? historical ? history : activityStats(snapshot.period, calendar.value) : null;
  const from = historical ? history?.from : snapshot.period.dates[0];
  const to = historical ? history?.to.slice(0, 10) : snapshot.period.dates.at(-1);
  const scope = config.scope === "profile" ? "GitHub profile" : "Selected repositories";
  const periodLabel = historical ? "Profile history" : "Last 365 days";
  const defaultTitle = historical ? `Profile history${from && to ? ` \xB7 ${from.slice(0, 4)}\u2013${to.slice(0, 4)}` : ""}` : "Activity streaks";
  const title = ["GitHub profile", "Selected repositories"].includes(config.title) ? defaultTitle : config.title;
  const { bg, text, accent, border } = config.colors;
  const nodes = [`<rect x=".5" y=".5" width="579" height="275" rx="16" fill="#${bg}" stroke="#${border}"/>`];
  const label2 = (x, y, value, size = 12, color = text, weight = 400) => {
    nodes.push(`<text x="${x}" y="${y}" fill="#${color}" font-size="${size}" font-weight="${weight}">${escapeSvg(value)}</text>`);
  };
  label2(24, 37, [...title].length > 32 ? `${[...title].slice(0, 31).join("")}\u2026` : title, 20, text, 600);
  label2(24, 62, `@${config.username}`, 13);
  label2(24, 89, `${scope} \xB7 ${periodLabel}`, 12, accent, 600);
  label2(24, 110, from && to ? `${from} \u2013 ${to} \xB7 UTC` : "History unavailable \xB7 no annual fallback");
  const values = [stats?.activeDays, stats?.currentStreak, stats?.longestStreak];
  ["Active days", "Current streak", "Longest streak"].forEach((name, index) => {
    const value = values[index];
    label2(24 + index * 178, 153, value === void 0 ? "\u2014" : formatCount(value), 29, text, 600);
    label2(24 + index * 178, 175, name, 12);
  });
  nodes.push(`<path d="M24 190H556" stroke="#${border}"/>`);
  label2(24, 210, "Streaks measured in days \xB7 Today is partial", 10);
  label2(24, 227, stats ? historical ? "Accessible profile history \xB7 Current streak may end yesterday" : "Within 365 dates \xB7 Not lifetime records \xB7 May end yesterday" : "Streak statistics unavailable \xB7 incomplete collection", 10);
  const observed = historical ? snapshot.metrics.activityHistory?.provenance?.observedAt : calendar.provenance?.observedAt;
  label2(24, 244, observed ? `Observed ${observed.slice(0, 10)} ${observed.slice(11, 16)} UTC` : "No complete data", 10);
  const notes = [options.demo ? "Sample data" : "", snapshot.visibility === "private-authorized" ? "Private data enabled" : ""].filter(Boolean).join(" \xB7 ");
  label2(24, 262, notes || "Gitography", 10, accent, 600);
  const description = `${scope}. ${periodLabel}${from && to ? ` from ${from} to ${to}` : " unavailable"}. UTC, today partial. ${stats ? `Active days: ${stats.activeDays}. Current streak: ${stats.currentStreak} days${stats.currentThrough ? ` through ${stats.currentThrough}` : ""}. Longest streak: ${stats.longestStreak} days. ${historical ? "Accessible GitHub profile contribution history." : "Bounded to the 365-date period, not lifetime records."}` : "Streak statistics unavailable."} ${notes}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="580" height="276" viewBox="0 0 580 276" role="img" aria-labelledby="title description"><title id="title">${escapeSvg(title)}</title><desc id="description">${escapeSvg(description)}</desc><g font-family="Segoe UI, Arial, sans-serif">${nodes.join("")}</g></svg>`;
}

// src/core/render-card.ts
function cardSections(config) {
  const sections = [];
  for (const item of config.show) {
    const previous = sections.at(-1);
    if (item !== "languages" && item !== "activity" && item !== "streaks" && previous && previous.every((key) => key !== "languages" && key !== "activity" && key !== "streaks")) previous.push(item);
    else sections.push([item]);
  }
  return sections;
}
function renderCard(config, snapshot, options = {}) {
  const panels = cardSections(config).map((show) => {
    const sectionConfig = { ...config, show };
    return show[0] === "languages" ? renderLanguages(sectionConfig, snapshot, options) : show[0] === "activity" ? renderCalendar(sectionConfig, snapshot, options) : show[0] === "streaks" ? renderStreaks(sectionConfig, snapshot, options) : renderOverview(sectionConfig, snapshot, options);
  });
  if (panels.length === 1) return panels[0] ?? "";
  let height = 0;
  const nodes = panels.map((svg, index) => {
    const panelHeight = Number(svg.match(/height="(\d+)"/)?.[1]);
    if (!Number.isSafeInteger(panelHeight) || panelHeight < 1) throw new Error("Invalid section dimensions.");
    const y = height;
    height += panelHeight + (index < panels.length - 1 ? 12 : 0);
    return svg.replace("<svg ", `<svg x="0" y="${y}" `).replace('aria-labelledby="title description"', `aria-labelledby="section-${index}-title section-${index}-description"`).replace('id="title"', `id="section-${index}-title"`).replace('id="description"', `id="section-${index}-description"`);
  });
  const description = `${config.scope === "profile" ? "GitHub profile" : "Selected repositories"}. Sections in order: ${config.show.join(", ")}. ${options.demo ? "Fictional sample data." : ""}`;
  const summaries = panels.map((svg) => svg.match(/<desc id="description">([\s\S]*?)<\/desc>/)?.[1] ?? "").join(" ");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="580" height="${height}" viewBox="0 0 580 ${height}" role="img" aria-labelledby="title description"><title id="title">${escapeSvg(config.title)}</title><desc id="description">${escapeSvg(description)} ${summaries}</desc>${nodes.join("")}</svg>`;
}

// src/action/run.ts
async function runAction(environment, options = {}) {
  if (environment.GITHUB_ACTIONS !== "true") throw new ActionError("Gitography Action requires a GitHub Actions runner.");
  const secret = environment.INPUT_TOKEN?.trim() ?? "";
  const command = options.command ?? ((value) => {
    process.stdout.write(value);
  });
  if (secret) command(`::add-mask::${escapeCommandData(secret)}
`);
  const inputs = readActionInputs(environment);
  const output = await resolveWorkspaceOutput(environment.GITHUB_WORKSPACE, inputs.output);
  if (secret && output.outputPath.includes(secret)) throw new ActionError("Output paths must not contain credentials.");
  const channel = environment.GITHUB_OUTPUT;
  if (!channel || !(0, import_node_path3.isAbsolute)(channel)) throw new ActionError("GITHUB_OUTPUT must identify a separate existing runner command file.");
  let handle;
  try {
    const canonicalChannel = (0, import_node_path3.join)(await (0, import_promises2.realpath)((0, import_node_path3.dirname)(channel)), (0, import_node_path3.basename)(channel));
    if ((0, import_node_path3.relative)(canonicalChannel, output.target) === "") throw new ActionError("GITHUB_OUTPUT must identify a separate existing runner command file.");
    if (!(await (0, import_promises2.lstat)(channel)).isFile()) throw new Error();
    handle = await (0, import_promises2.open)(channel, import_node_fs.constants.O_WRONLY | import_node_fs.constants.O_APPEND | (import_node_fs.constants.O_NOFOLLOW ?? 0));
    const metadata = await handle.stat();
    if (!metadata.isFile() || metadata.nlink > 1) throw new Error();
  } catch (error) {
    await handle?.close().catch(() => {
    });
    if (error instanceof ActionError) throw error;
    throw new ActionError("The runner output command file is unavailable.");
  }
  try {
    let snapshot;
    try {
      snapshot = await collectActionCard(inputs.config, {
        includePrivate: inputs.includePrivate,
        token: secret,
        ...options.transport ? { transport: options.transport } : {},
        ...options.now ? { now: options.now } : {}
      });
    } catch (error) {
      if (error instanceof ActionError) throw error;
      throw new ActionError("GitHub data collection failed. Previous output was preserved.");
    }
    const svg = renderCard(inputs.config, snapshot);
    if (secret && (svg.includes(secret) || svg.includes(escapeSvg(secret)))) throw new ActionError("Generated SVG must not contain credentials.");
    await checkWorkspaceOutput(output);
    let previous;
    try {
      previous = await (0, import_promises2.readFile)(output.target);
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) throw new ActionError("Could not read previous output.");
    }
    const changed = previous?.equals(Buffer.from(svg, "utf8")) !== true;
    if (changed) await writeSvgAtomically(output.target, svg, void 0, () => checkWorkspaceOutput(output));
    else await checkWorkspaceOutput(output);
    await handle.writeFile(`output_path=${output.outputPath}
changed=${changed}
`, "utf8");
    return { outputPath: output.outputPath, changed };
  } finally {
    await handle.close();
  }
}

// src/action/index.ts
void runAction(process.env).catch((error) => {
  const message = actionErrorMessage(error);
  if (process.env.GITHUB_ACTIONS === "true") process.stdout.write(`::error::${escapeCommandData(message)}
`);
  else process.stderr.write(`${message}
`);
  process.exitCode = 1;
});
