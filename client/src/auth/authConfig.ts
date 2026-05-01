import { PublicClientApplication, Configuration } from '@azure/msal-browser';

const AUTH_ENABLED = import.meta.env.VITE_AUTH_ENABLED === 'true';
const CLIENT_ID    = import.meta.env.VITE_AZURE_CLIENT_ID as string;
const TENANT_ID    = import.meta.env.VITE_AZURE_TENANT_ID as string;

export const LOGIN_SCOPES = [`api://${CLIENT_ID}/access_as_user`];

const msalConfig: Configuration = {
  auth: {
    clientId:    CLIENT_ID ?? 'placeholder',
    authority:   `https://login.microsoftonline.com/${TENANT_ID ?? 'common'}`,
    redirectUri: window.location.origin,
  },
  cache: {
    cacheLocation:          'sessionStorage',
    storeAuthStateInCookie: false,
  },
};

export const msalInstance = AUTH_ENABLED ? new PublicClientApplication(msalConfig) : null;
