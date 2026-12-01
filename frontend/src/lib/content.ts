import { cache } from 'react';
import { safePublicFetch, safePublicList } from './api';
import type { Career, Page, Project, ProjectCategory, Service, SettingsMap } from './types';

export const getSettings = cache(async (): Promise<SettingsMap> => {
  return (await safePublicFetch<SettingsMap>('/public/settings')) ?? {};
});

export const getServices = cache(async (): Promise<Service[]> => {
  return safePublicList<Service>('/public/services');
});

export const getService = cache(async (slug: string): Promise<Service | null> => {
  return safePublicFetch<Service>(`/public/services/${encodeURIComponent(slug)}`);
});

export const getProjects = cache(async (): Promise<Project[]> => {
  return safePublicList<Project>('/public/projects');
});

export const getProjectCategories = cache(async (): Promise<ProjectCategory[]> => {
  return safePublicList<ProjectCategory>('/public/projects/categories');
});

export const getProject = cache(async (slug: string): Promise<Project | null> => {
  return safePublicFetch<Project>(`/public/projects/${encodeURIComponent(slug)}`);
});

export const getCareers = cache(async (): Promise<Career[]> => {
  return safePublicList<Career>('/public/careers');
});

export const getCareer = cache(async (slug: string): Promise<Career | null> => {
  return safePublicFetch<Career>(`/public/careers/${encodeURIComponent(slug)}`);
});

export const getPage = cache(async (slug: string): Promise<Page | null> => {
  return safePublicFetch<Page>(`/public/pages/${encodeURIComponent(slug)}`);
});

export function setting(settings: SettingsMap, key: string, fallback = ''): string {
  const value = settings[key];
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return fallback;
}

export function settingBool(settings: SettingsMap, key: string, fallback = false): boolean {
  const value = settings[key];
  return typeof value === 'boolean' ? value : fallback;
}

export function contactEmail(settings: SettingsMap): string {
  return setting(settings, 'contact.email');
}

export function contactPhone(settings: SettingsMap): string {
  return setting(settings, 'contact.phone');
}

export function whatsappNumber(settings: SettingsMap): string {
  return setting(settings, 'contact.whatsapp').replace(/[^\d]/g, '');
}
