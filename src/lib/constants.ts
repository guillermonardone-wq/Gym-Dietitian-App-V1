export const APP_NAME = 'The Gym Dietitian';
export const APP_DESCRIPTION =
  'Professional nutrition and diet planning for fitness enthusiasts';
export const APP_URL = process.env.APP_URL || 'http://localhost:3000';

export const BRAND_COLORS = {
  primaryGold: '#9C8B6E',
  secondaryGold: '#8b7d63',
  darkText: '#3d3528',
  lightBg: '#F5F0E8',
} as const;

export const PAGES = {
  HOME: '/',
  SIGNIN: '/signin',
  SIGNUP: '/signup',
  DASHBOARD: '/dashboard',
  CLIENTS: '/clients',
  PLANS: '/plans',
  MEALS: '/meals',
  ADMIN: '/admin',
} as const;

export const API_ROUTES = {
  AUTH: '/api/auth',
  USERS: '/api/users',
  CLIENTS: '/api/clients',
  PLANS: '/api/plans',
  MEALS: '/api/meals',
  ADMIN: '/api/admin',
} as const;

export const PAGINATION = {
  DEFAULT_PAGE_SIZE: 10,
  MAX_PAGE_SIZE: 100,
} as const;

export const VALIDATION = {
  PASSWORD_MIN_LENGTH: 8,
  PASSWORD_REGEX:
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])\S+$/,
  EMAIL_REGEX: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
} as const;

export const SESSION = {
  MAX_AGE: 60 * 60 * 24 * 7,
  COOKIE_NAME: 'auth-session',
} as const;
