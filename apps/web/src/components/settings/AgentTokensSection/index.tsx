import { useCallback, useEffect, useState } from 'react';
import { IconCheck, IconChevronDown, IconCopy, IconKey, IconPlus, IconRobot } from '@tabler/icons-react';
import SectionCard from '../SectionCard';
import Badge from '../../ui/Badge';
import { useConfirm } from '../../../hooks/useConfirm';
import { useToast } from '../../../hooks/useToast';
import { api } from '../../../lib/api';
import { errorMessage } from '../../../lib/errorMessage';
import { formatDate } from '../../../lib/format';
import { t } from '../../../lib/i18n';
import { AGENT_TOKENS_TEXT } from './constants';
import './style.scss';

interface TokenRow {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  expiresAt: string | null;
  revokedAt: string | null;
  lastUsedAt: string | null;
}

const scopeLabel = (value: string): string =>
  t(AGENT_TOKENS_TEXT.scopes.find((scope) => scope.value === value)?.label ?? value);

const isExpired = (token: TokenRow): boolean =>
  Boolean(token.expiresAt && new Date(token.expiresAt).getTime() < Date.now());

/** Personal API tokens for MCP agent access: create (shown once), list, revoke. */
const AgentTokensSection = () => {
  const toast = useToast();
  const confirm = useConfirm();
  const [tokens, setTokens] = useState<TokenRow[] | null>(null);
  const [name, setName] = useState('');
  const [scopes, setScopes] = useState<string[]>(['tasks:read', 'shopping:read']);
  const [created, setCreated] = useState<string | null>(null);
  const [copied, setCopied] = useState<'token' | 'mcp' | null>(null);
  const [creating, setCreating] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [recreatingId, setRecreatingId] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      setTokens(await api.get<TokenRow[]>('/api/v1/agent/tokens'));
    } catch {
      setTokens([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setCreating(true);
    setCopied(null);
    try {
      const result = await api.post<{ token: string }>('/api/v1/agent/tokens', { name, scopes });
      setCreated(result.token);
      setName('');
      await load();
    } catch (error) {
      toast.error(t(AGENT_TOKENS_TEXT.createFailed), errorMessage(error));
    } finally {
      setCreating(false);
    }
  };

  const recreate = async (token: TokenRow) => {
    const confirmed = await confirm({
      title: t(AGENT_TOKENS_TEXT.recreateTitle),
      description: t(AGENT_TOKENS_TEXT.recreateDescription, [token.name]),
      confirmLabel: t(AGENT_TOKENS_TEXT.recreateConfirm),
      cancelLabel: t('ביטול'),
    });
    if (!confirmed) return;

    setRecreatingId(token.id);
    setCopied(null);
    try {
      const result = await api.post<{ token: string }>('/api/v1/agent/tokens', {
        name: token.name,
        scopes: token.scopes,
      });
      setCreated(result.token);
      await load();
    } catch (error) {
      toast.error(t(AGENT_TOKENS_TEXT.createFailed), errorMessage(error));
    } finally {
      setRecreatingId(null);
    }
  };

  const revoke = async (token: TokenRow) => {
    const confirmed = await confirm({
      title: t(AGENT_TOKENS_TEXT.revokeTitle),
      description: t(AGENT_TOKENS_TEXT.revokeDescription, [token.name]),
      confirmLabel: t(AGENT_TOKENS_TEXT.revokeConfirm),
      cancelLabel: t('ביטול'),
      tone: 'danger',
    });
    if (!confirmed) return;

    setRevokingId(token.id);
    try {
      await api.del(`/api/v1/agent/tokens/${token.id}`);
      toast.success(t(AGENT_TOKENS_TEXT.revokedToast));
      await load();
    } catch (error) {
      toast.error(t(AGENT_TOKENS_TEXT.revokeFailed), errorMessage(error));
    } finally {
      setRevokingId(null);
    }
  };

  const copy = async (value: string, which: 'token' | 'mcp') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(which);
      toast.success(t(AGENT_TOKENS_TEXT.copied));
    } catch {
      setCopied(null);
      toast.error(t(AGENT_TOKENS_TEXT.copyFailed));
    }
  };

  const toggle = (scope: string) =>
    setScopes((prev) => (prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]));

  return (
    <SectionCard
      title={t(AGENT_TOKENS_TEXT.title)}
      description={t(AGENT_TOKENS_TEXT.description)}
      icon={IconRobot}
    >
      <form
        className="agent-tokens__form"
        onSubmit={(event) => {
          event.preventDefault();
          void create();
        }}
      >
        <div className="agent-tokens__create-row">
          <div>
            <label htmlFor="agent-token-name" className="label">
              {t(AGENT_TOKENS_TEXT.nameLabel)}
            </label>
            <input
              id="agent-token-name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t(AGENT_TOKENS_TEXT.namePlaceholder)}
            />
          </div>
          <button
            type="submit"
            className="btn-primary"
            disabled={!name.trim() || !scopes.length || creating}
          >
            <IconPlus className="h-4 w-4" />
            {creating ? t(AGENT_TOKENS_TEXT.creating) : t(AGENT_TOKENS_TEXT.create)}
          </button>
        </div>

        <div>
          <span className="label">{t(AGENT_TOKENS_TEXT.scopesLabel)}</span>
          <div className="agent-tokens__scopes">
            {AGENT_TOKENS_TEXT.scopes.map((scope) => {
              const selected = scopes.includes(scope.value);
              return (
                <button
                  key={scope.value}
                  type="button"
                  aria-pressed={selected}
                  className={`agent-tokens__scope${selected ? ' agent-tokens__scope--selected' : ''}`}
                  onClick={() => toggle(scope.value)}
                >
                  {selected && <IconCheck className="agent-tokens__scope-icon" />}
                  {t(scope.label)}
                </button>
              );
            })}
          </div>
          <p className="agent-tokens__hint">{t(AGENT_TOKENS_TEXT.scopesHint)}</p>
        </div>
      </form>

      {created && (
        <div className="agent-tokens__created">
          <p className="agent-tokens__created-title">{t(AGENT_TOKENS_TEXT.createdTitle)}</p>
          <p className="agent-tokens__created-hint">{t(AGENT_TOKENS_TEXT.copyHint)}</p>
          <div className="agent-tokens__copy-row">
            <input
              dir="ltr"
              className="input agent-tokens__copy-input"
              value={created}
              readOnly
              onFocus={(event) => event.target.select()}
              aria-label={t(AGENT_TOKENS_TEXT.tokenAriaLabel)}
            />
            <button
              type="button"
              className="btn-secondary btn-sm shrink-0"
              onClick={() => void copy(created, 'token')}
            >
              <IconCopy className="h-4 w-4" />
              {copied === 'token' ? t(AGENT_TOKENS_TEXT.copied) : t(AGENT_TOKENS_TEXT.copy)}
            </button>
          </div>
        </div>
      )}

      <div className="agent-tokens__mcp">
        <span className="agent-tokens__mcp-label">{t(AGENT_TOKENS_TEXT.mcpLabel)}</span>
        <div className="agent-tokens__copy-row">
          <input
            dir="ltr"
            className="input agent-tokens__copy-input"
            value={AGENT_TOKENS_TEXT.mcpUrl}
            readOnly
            onFocus={(event) => event.target.select()}
            aria-label={t(AGENT_TOKENS_TEXT.mcpAriaLabel)}
          />
          <button
            type="button"
            className="btn-secondary btn-sm shrink-0"
            onClick={() => void copy(AGENT_TOKENS_TEXT.mcpUrl, 'mcp')}
          >
            <IconCopy className="h-4 w-4" />
            {copied === 'mcp' ? t(AGENT_TOKENS_TEXT.copied) : t(AGENT_TOKENS_TEXT.copy)}
          </button>
        </div>
      </div>

      <h3 className="agent-tokens__list-title">{t(AGENT_TOKENS_TEXT.listTitle)}</h3>
      <p className="agent-tokens__hint">{t(AGENT_TOKENS_TEXT.copyAgainHint)}</p>
      {tokens === null ? (
        <p className="text-sm text-ink-secondary">{t(AGENT_TOKENS_TEXT.loading)}</p>
      ) : tokens.length === 0 ? (
        <p className="agent-tokens__empty">{t(AGENT_TOKENS_TEXT.empty)}</p>
      ) : (
        <ul className="agent-tokens__list">
          {tokens.map((token) => {
            const expired = isExpired(token);
            const inactive = Boolean(token.revokedAt) || expired;
            return (
              <li
                key={token.id}
                className={`agent-tokens__item${inactive ? ' agent-tokens__item--inactive' : ''}`}
              >
                <span className="agent-tokens__item-icon" aria-hidden="true">
                  <IconKey className="h-4 w-4" />
                </span>
                <span className="agent-tokens__item-main">
                  <span className="agent-tokens__item-head">
                    <span className="agent-tokens__item-name">{token.name}</span>
                    <Badge variant={inactive ? 'error' : 'success'}>
                      {token.revokedAt
                        ? t(AGENT_TOKENS_TEXT.revoked)
                        : expired
                          ? t(AGENT_TOKENS_TEXT.expired)
                          : t(AGENT_TOKENS_TEXT.active)}
                    </Badge>
                    <span className="agent-tokens__item-prefix" dir="ltr">
                      {token.prefix}…
                    </span>
                  </span>
                  <span className="agent-tokens__item-meta">
                    {token.lastUsedAt
                      ? t(AGENT_TOKENS_TEXT.lastUsed, [formatDate(token.lastUsedAt)])
                      : t(AGENT_TOKENS_TEXT.neverUsed)}
                    {token.expiresAt &&
                      ` · ${t(AGENT_TOKENS_TEXT.expires, [formatDate(token.expiresAt)])}`}
                  </span>
                  <span className="agent-tokens__item-scopes">
                    {token.scopes.map((scope) => (
                      <Badge key={scope}>{scopeLabel(scope)}</Badge>
                    ))}
                  </span>
                </span>
                {!inactive && (
                  <button
                    type="button"
                    className="btn-secondary btn-sm shrink-0"
                    disabled={recreatingId === token.id}
                    onClick={() => void recreate(token)}
                  >
                    <IconCopy className="h-4 w-4" />
                    {t(AGENT_TOKENS_TEXT.recreate)}
                  </button>
                )}
                {!inactive && (
                  <button
                    type="button"
                    className="btn-ghost btn-sm shrink-0 text-error"
                    disabled={revokingId === token.id}
                    onClick={() => void revoke(token)}
                    aria-label={t(AGENT_TOKENS_TEXT.revokeTitle)}
                  >
                    {t(AGENT_TOKENS_TEXT.revoke)}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <button
        type="button"
        className="agent-tokens__guide-toggle"
        aria-expanded={guideOpen}
        onClick={() => setGuideOpen((open) => !open)}
      >
        {t(AGENT_TOKENS_TEXT.guideTitle)}
        <IconChevronDown
          className={`agent-tokens__guide-chevron${guideOpen ? ' agent-tokens__guide-chevron--open' : ''}`}
          aria-hidden="true"
        />
      </button>
      {guideOpen && (
        <div className="agent-tokens__guide">
          <ol className="agent-tokens__guide-steps">
            {AGENT_TOKENS_TEXT.guideSteps.map((step) => (
              <li key={step}>{t(step)}</li>
            ))}
          </ol>
          <p className="agent-tokens__guide-label">{t(AGENT_TOKENS_TEXT.guideClaudeCodeLabel)}</p>
          <pre className="agent-tokens__guide-code" dir="ltr">
            {t(AGENT_TOKENS_TEXT.guideClaudeCode)}
          </pre>
          <p className="agent-tokens__guide-label">{t(AGENT_TOKENS_TEXT.guideCursorLabel)}</p>
          <pre className="agent-tokens__guide-code" dir="ltr">
            {t(AGENT_TOKENS_TEXT.guideCursor)}
          </pre>
          <p className="agent-tokens__guide-note">{t(AGENT_TOKENS_TEXT.guideSecurity)}</p>
        </div>
      )}
    </SectionCard>
  );
};

export default AgentTokensSection;
