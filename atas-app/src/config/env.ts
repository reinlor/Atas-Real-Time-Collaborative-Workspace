export interface AppEnv {
  readonly apiBaseUrl: string;
  readonly googleClientId: string;
}

const rawApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
const rawGoogleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();

export const env: AppEnv = Object.freeze({
  apiBaseUrl: rawApiBaseUrl ? rawApiBaseUrl.replace(/\/+$/, '') : 'http://localhost:3000',
  googleClientId: rawGoogleClientId ?? '',
});
