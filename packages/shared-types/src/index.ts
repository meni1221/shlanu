// Shared types for Shlanu, split by domain. This barrel re-exports every
// domain module, so existing imports from '@shlanu/shared-types' keep working
// unchanged; new code may import a domain module directly.

export * from './common';
export * from './auth';
export * from './family';
export * from './notifications';
export * from './tasks';
export * from './shopping';
export * from './calendar';
export * from './baby';
export * from './budget';
export * from './dashboard';
export * from './api';
