# Action validation

Use the manual workflow to verify the committed Action bundle, runner outputs, and expected failures. For end-user workflow setup, see [usage instructions](../usage/WORKFLOWS.md).

## Manual validation

The committed `.github/workflows/action-validation.yml` invokes the local Action with `uses: ./` after checkout. It does not build the Action or install npm dependencies, commit SVGs, or push changes. Node setup is used for the separate verification helper; the Action itself uses the runtime from `action.yml`.

After committing/pushing the workflow to the default branch:

1. Open **Actions → Action validation → Run workflow**, selecting `main`.
2. Set `username` to the intended GitHub login and `public_repository` to a public repository with known activity.
3. Enable **run_private_tests** to read the current repository, if it is private, using the automatic job token. The job declares Contents, Issues, and Pull requests read permissions; no data-reading PAT is required for this same-repository case.
4. Enable **run_profile_tests** to exercise the profile credentials. Private profile activity runs only when both switches are enabled.
5. Inspect the job summary and download the `gitography-action-validation-*` artifact. SVGs are retained for one day. Disabled cases are reported as not requested and do not count as verified coverage.

The workflow tests public repository generation, optional private repository/profile generation, and three expected rejections: output outside the workspace, invalid scope/selection, and a denied credential. Rejected steps intentionally use `continue-on-error`; the verifier requires their **outcome** to be failure, confirms they emitted no success outputs, and checks that the original public SVG is byte-identical. These expected red steps do not indicate a failed validation if the final verifier succeeds. Unexpected success is a test failure.

Public/private cards must have the expected visibility label and publication outputs. The final upload includes only generated SVGs. A failed required generation or verifier prevents upload and a successful job summary. The runner's temporary baseline record contains only a SHA-256 digest, not private source records or credentials.

Manual dispatch requires the workflow file to exist on the default branch. The workflow is deliberately not scheduled and not triggered on pull requests. GitHub's [dispatch and schedule behavior](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows) explains these trigger constraints.

## Repository Secrets

For the profile cases, create these names under **Settings → Secrets and variables → Actions → New repository secret**:

| Repository Secret | Credential requirement |
|---|---|
| `GITOGRAPHY_PUBLIC_CLASSIC_TOKEN` | A classic public token with no scopes |
| `GITOGRAPHY_PROFILE_TOKEN` | A classic token with exactly `read:user`, belonging to the requested username |

The local `.env` file is not uploaded or read by GitHub. Secret names are workflow choices; the Action receives one credential through its `token` input for each invocation. Do not paste credentials into workflow YAML, generated files, issue comments, or logs. The verifier checks only whether requested Secrets are configured; it does not print them. Capability/identity checks occur inside the Action. See [credential requirements](CREDENTIAL_VERIFICATION.md) and GitHub's [Secret setup instructions](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets).

## Validation coverage

All generation cases in the manual workflow include `reviews`, including the private profile contribution path with its existing read:user credential. This is configured coverage, not evidence that a remote run has passed. Repository review collection reads all PRs/reviews under its documented caps and anonymous quotas; use a small public baseline repository. Local fixture tests cover repeated reviews, submission boundaries, old/open PRs, private endpoint permissions, unsafe pagination, caps, malformed/duplicate records, missing metrics and previous-file preservation. Private live review coverage must be verified separately.

The public repository baseline, optional public profile and optional private selected-repository cases include `merged_prs`. The existing private profile case remains activity-only and uses its read:user credential; it does not verify private profile merged PR access. That additional path requires same-user profile-reading plus repo access and separate live verification. Fixture tests cover its authorization and collection failures without requiring a private token.

The manual workflow verifies requested generation cases, output/visibility labels, expected rejections, and byte-identical baseline preservation. Disabled cases are not verified coverage. Inspect the summary and generated SVG artifacts for each run; local tests alone do not prove runner permissions or live API availability. Private owned-metadata and nonempty private PR/issue coverage limitations are documented in [the credential guide](CREDENTIAL_VERIFICATION.md#validation-coverage-and-limits).
