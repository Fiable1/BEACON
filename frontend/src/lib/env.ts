export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');

export const API_BASE = (process.env.API_URL_INTERNAL ?? 'http://localhost:4000/api/v1').replace(/\/$/, '');

export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? '';

export const COOKIE_ACCESS = 'beacon_access';
export const COOKIE_REFRESH = 'beacon_refresh';

export const IS_PRODUCTION = process.env.NODE_ENV === 'production';
