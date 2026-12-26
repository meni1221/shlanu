import { PUBLIC_PATHS } from './constants';
import type { ModelContext } from './types';

const registeredTools = new WeakMap<ModelContext, Set<string>>();

export const text = (value: string) => ({ content: [{ type: 'text' as const, text: value }] });

export const isPublicPath = (pathname: string): boolean =>
  PUBLIC_PATHS.has(pathname.replace(/\/+$/, '') || '/');

export const isAppPath = (pathname: string): boolean =>
  pathname === '/app' || pathname.startsWith('/app/');

export const claimTool = (modelContext: ModelContext, name: string): boolean => {
  const names = registeredTools.get(modelContext) ?? new Set<string>();
  if (names.has(name)) return false;
  names.add(name);
  registeredTools.set(modelContext, names);
  return true;
};

