import { runAction } from './run.ts';
import { actionErrorMessage, escapeCommandData } from './errors.ts';

void runAction(process.env).catch(error => {
  const message = actionErrorMessage(error);
  if (process.env.GITHUB_ACTIONS === 'true') process.stdout.write(`::error::${escapeCommandData(message)}\n`);
  else process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});
