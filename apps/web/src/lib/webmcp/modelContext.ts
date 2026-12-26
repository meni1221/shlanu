import { PUBLIC_PATHS } from './constants';
import type { ModelContext, ModelContextTool } from './types';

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

export const registerToolOnce = (modelContext: ModelContext, tool: ModelContextTool): void => {
  const names = registeredTools.get(modelContext) ?? new Set<string>();
  if (names.has(tool.name)) return;
  modelContext.registerTool(tool);
  names.add(tool.name);
  registeredTools.set(modelContext, names);
};

export const readOnlyAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

export const writeAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
};
