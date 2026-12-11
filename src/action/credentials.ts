import { API_ORIGIN, createClient, object } from '../core/github-client.ts';
import { ActionError } from './errors.ts';

export async function verifyProfileCredential(username: string, token: string, includePrivate: boolean, ownedRepositories: boolean, activity: boolean, transport?: typeof fetch, mergedPullRequests = false): Promise<void> {
  // Prefix identifies the supported credential family; authorization/scopes must still
  // be confirmed by GitHub. Missing headers never mean an empty granted-scope list.
  if (!/^gh[po]_/.test(token)) throw new ActionError('Automatic profile verification requires a classic PAT or OAuth token with verifiable scopes. Fine-grained and installation tokens are not verified for profile aggregates.');
  const client = createClient({ username, token, ...(transport ? { transport } : {}) });
  let response;
  try { response = await client.request(`${API_ORIGIN}/user`); }
  catch { throw new ActionError('GitHub credential authentication failed.'); }
  const login = object(response.value).login;
  if (typeof login !== 'string' || !/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(login) || response.oauthScopes === null) throw new ActionError('GitHub did not provide verifiable credential identity and OAuth scopes.');
  const scopes = response.oauthScopes.split(',').map(scope => scope.trim()).filter(Boolean);
  if (!includePrivate) {
    if (scopes.some(scope => scope !== 'public_repo')) throw new ActionError('Public profile activity requires a token with no private access: a classic token with no scopes, or only public_repo.');
    return;
  }
  if (login.toLowerCase() !== username) throw new ActionError('Private profile collection requires a credential belonging to the requested user.');
  if (ownedRepositories && !scopes.includes('repo')) throw new ActionError('Private profile stars/languages require complete owned-repository access. Use repository scope with a selected-repository token, or a separately authorized classic repo credential.');
  if (mergedPullRequests && !scopes.includes('repo')) throw new ActionError('Private profile merged PRs require classic repo access in addition to profile-reading access. A read:user token alone cannot read private PR records.');
  if (activity && !scopes.includes('read:user') && !scopes.includes('user')) throw new ActionError('Private profile activity requires the read:user scope.');
}
