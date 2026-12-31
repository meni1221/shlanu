import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

describe('popup layout', () => {
  it('centers the shared modal and scrolls only its body', () => {
    const modal = source('components/ui/Modal/index.tsx');
    expect(modal).toContain('items-center justify-center');
    expect(modal).toContain('h-[100dvh]');
    expect(modal).toContain('max-h-full min-h-0');
    expect(modal).toContain('min-h-0 flex-1 overflow-y-auto overscroll-contain');
    expect(modal).toContain('useScrollLock(open)');
    expect(modal).toContain('createPortal(');
    expect(modal).toContain('document.body');
  });

  it('locks the page and scrolls inside post-login prompts', () => {
    const shell = source('components/onboarding/PostLoginPrompts/PromptShell/index.tsx');
    const shellStyle = source('components/onboarding/PostLoginPrompts/PromptShell/style.scss');
    const inviteStyle = source(
      'components/onboarding/PostLoginPrompts/PartnerInvitePrompt/style.scss'
    );
    expect(shell).toContain('useScrollLock(true)');
    expect(shell).toContain('createPortal(');
    const invite = source(
      'components/onboarding/PostLoginPrompts/PartnerInvitePrompt/index.tsx'
    );
    expect(invite).toContain('createPortal(');
    for (const style of [shellStyle, inviteStyle]) {
      expect(style).toContain('items-center justify-center');
      expect(style).toContain('max-h-full');
      expect(style).toContain('overflow-y-auto overscroll-contain');
    }
  });

  it('keeps tall menus and notices scrolling inside themselves', () => {
    const files = [
      'components/layout/Header/index.tsx',
      'pages/DashboardPage/QuickActions/index.tsx',
      'components/accessibility/AccessibilityMenu/index.tsx',
      'components/ui/CookieNotice/index.tsx',
      'components/security/LockScreen/index.tsx',
    ];
    for (const file of files) {
      expect(source(file)).toContain('overflow-y-auto overscroll-contain');
      expect(source(file)).toContain('100dvh');
    }
  });
});
