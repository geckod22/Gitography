# Workflow setup and troubleshooting

Use the [complete workflow](../../README.md#use-the-github-action) to generate a card and commit it to your repository. For a profile README, the repository should be YOUR_USERNAME/YOUR_USERNAME. Replace YOUR_USERNAME with your login and configure [the appropriate Secret](CREDENTIALS.md).

Save the workflow under .github/workflows/ in your default branch. Then open Actions → Update Gitography card → Run workflow. After it creates assets/gitography.svg, embed it in the README:

```markdown
![My GitHub activity](assets/gitography.svg)
```

## Automatic updates

The example also runs daily at 04:17 UTC. Change the cron expression to your preferred schedule; GitHub can delay scheduled runs. Manual runs remain available through workflow_dispatch.

The workflow needs contents: write to commit the generated image. The data-reading token and the automatic workflow token have different purposes: the first reads profile data; the second pushes the SVG. Repository policies must allow that push. If your branch requires pull requests, adapt publication to that process instead of bypassing protection.

The example commits only when changed is true and stages only output_path. Generation itself does not commit or push.

## Multiple cards and themes

Add separate generation steps with different output paths for standalone cards, selected repositories, or light/dark variants. Publish every generated path you want to keep. See [card options and embedding](CARDS.md).

Keep the Action reference fixed to a reviewed full commit SHA when you need reproducible behavior. A reference to main follows subsequent changes to that branch.

## Troubleshooting

| Problem | What to check |
|---|---|
| Workflow is not listed or cannot be run manually | Save it in the default branch and include workflow_dispatch |
| Public profile activity fails credential verification | Use a classic token with no scopes; check the Secret name and expiry |
| Private profile card fails | Token belongs to username, private opt-in is enabled, and scopes cover every requested section |
| Selected repository cannot be read | Repository spelling, token selection/permissions, organization restrictions, and requested activity endpoints |
| API quota or pagination limit is reached | Wait for quota reset, generate less often, or reduce the repository selection; do not interpret incomplete data as zero |
| Output path is rejected | Use a normal relative SVG path inside the checkout, without parent traversal or linked directories |
| Commit/push is rejected | contents: write, checkout credentials, repository workflow permissions, and branch protection |
| README image is missing | First generation succeeded, the SVG was committed, and the README path matches output |
| Profile and repository activity differ | They measure different activity; see [metric meanings](CARDS.md#metric-scopes) |

A failed collection leaves the last generated SVG in place. Check the failed step's message, correct the cause, and rerun the workflow. Previously committed images remain viewable even if a later update fails.
