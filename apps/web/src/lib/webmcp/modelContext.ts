import { PUBLIC_PATHS } from './constants';
import type { ModelContext } from './types';

const registeredTools = new WeakMap<ModelContext, Set<string>>();

export const text = (value: string) => ({ content: [{ type: 'text' as const, text: value }] });

export const isPublicPath = (pathname: string): boolean =>
  PUBLIC_PATHS.has(pathname.replace(/\/+$/, '') || '/');

export const isAppPath = (pathname: string): boolean =>
  pathname === '/app' || pathname.startsWith('/app/');

export const getModelContext = (): ModelContext | undefined => {
  if (typeof window === 'undefined') return undefined;
  const doc =
    typeof document === 'undefined'
      ? undefined
      : (document as Document & { modelContext?: ModelContext }).modelContext;
  if (doc?.registerTool) return doc;
  const nav =
    typeof navigator === 'undefined'
      ? undefined
      : (navigator as Navigator & { modelContext?: ModelContext }).modelContext;
  return nav?.registerTool ? nav : undefined;
};

export const claimTool = (modelContext: ModelContext, name: string): boolean => {
  const names = registeredTools.get(modelContext) ?? new Set<string>();
  if (names.has(name)) return false;
  names.add(name);
  registeredTools.set(modelContext, names);
  return true;
};

