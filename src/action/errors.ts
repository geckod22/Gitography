import { ConfigurationError } from '../core/config.ts';
import { AccessPolicyError } from '../core/access.ts';
import { OutputError } from '../node/output.ts';

export class ActionError extends Error {}

export function actionErrorMessage(error: unknown): string {
  return error instanceof ActionError || error instanceof ConfigurationError || error instanceof AccessPolicyError || error instanceof OutputError
    ? error.message : 'Gitography Action failed. No success outputs were confirmed.';
}

export function escapeCommandData(value: string): string {
  return value.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
}
