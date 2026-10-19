import { request } from './client';

export type User = { id: number; email: string; displayName: string };

export type LoginChallenge = { challengeId: string; expiresAt: string; emailHint: string };

export const register = (input: { email: string; displayName: string; password: string }) =>
  request<{ user: User }>('POST', '/api/auth/register', input);

export const login = (input: { email: string; password: string }) =>
  request<LoginChallenge>('POST', '/api/auth/login', input);

export const verifyCode = (input: { challengeId: string; code: string }) =>
  request<{ user: User }>('POST', '/api/auth/otp/verify', input);

export const resendCode = (input: { challengeId: string }) =>
  request<{ expiresAt: string }>('POST', '/api/auth/otp/resend', input);

export const logout = () => request<void>('POST', '/api/auth/logout');

export const logoutAll = () => request<void>('POST', '/api/auth/logout-all');

export const fetchMe = () => request<{ user: User }>('GET', '/api/auth/me');
