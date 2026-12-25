import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import {
  applyAccessibilitySettings,
  loadAccessibilitySettings,
} from './components/accessibility/settings';
import { queryClient } from './lib/queryClient';
import { initTheme } from './lib/theme';
import { registerServiceWorker } from './lib/push';
import { initSentry } from './lib/sentry';
import { registerWebMcpTools } from './lib/webmcp';
import './index.scss';

// Opt in early to the two v7 behaviours we already rely on, so the router stops
// logging its deprecation warnings and the upgrade stays a no-op:
// `v7_startTransition` wraps router state updates in `startTransition`, and
// `v7_relativeSplatPath` changes how relative paths resolve under splat routes.
const ROUTER_FUTURE_FLAGS = {
  v7_startTransition: true,
  v7_relativeSplatPath: true,
} as const;

// Apply the saved accessibility preferences before the first render, so a
// non-default root font size does not visibly rescale the app after load.
applyAccessibilitySettings(loadAccessibilitySettings());
initTheme();

// No-op unless VITE_SENTRY_DSN was set for this build (see lib/sentry.ts).
initSentry();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter future={ROUTER_FUTURE_FLAGS}>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
);

// Registered on every load: it makes the app installable, and the worker is
// what can show a notification while every tab is closed.
void registerServiceWorker();

// Read-only WebMCP navigation tools for browser agents, public pages only.
registerWebMcpTools();
