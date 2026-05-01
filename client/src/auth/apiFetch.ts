import { InteractionRequiredAuthError } from '@azure/msal-browser';
import { msalInstance, LOGIN_SCOPES } from './authConfig';

const AUTH_ENABLED = import.meta.env.VITE_AUTH_ENABLED === 'true';

export async function apiFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  if (!AUTH_ENABLED) return fetch(input, init);

  const account = msalInstance.getActiveAccount() ?? msalInstance.getAllAccounts()[0];

  let accessToken: string;
  try {
    const result = await msalInstance.acquireTokenSilent({ scopes: LOGIN_SCOPES, account });
    accessToken = result.accessToken;
  } catch (err) {
    if (err instanceof InteractionRequiredAuthError) {
      await msalInstance.acquireTokenRedirect({ scopes: LOGIN_SCOPES });
    }
    throw err;
  }

  return fetch(input, {
    ...init,
    headers: { ...init?.headers, Authorization: `Bearer ${accessToken}` },
  });
}
