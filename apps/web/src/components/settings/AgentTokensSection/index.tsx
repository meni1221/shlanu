import { useCallback, useEffect, useState } from 'react';
import { IconRobot } from '@tabler/icons-react';
import SectionCard from '../SectionCard';
import { api } from '../../../lib/api';
import { t } from '../../../lib/i18n';
import { AGENT_TOKENS_TEXT } from './constants';
import './style.scss';

interface TokenRow {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  revokedAt: string | null;
}

/** Personal API tokens for MCP agent access: create (shown once), list, revoke. */
const AgentTokensSection = () => {
  const [tokens, setTokens] = useState<TokenRow[]>([]);
  const [name, setName] = useState('');
  const [scopes, setScopes] = useState<string[]>(['tasks:read', 'shopping:read']);
  const [created, setCreated] = useState<string | null>(null);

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
    const result = await api.post<{ token: string }>('/api/v1/agent/tokens', { name, scopes });
    setCreated(result.token);
    setName('');
    await load();
  };

  const revoke = async (id: string) => {
    await api.del(`/api/v1/agent/tokens/${id}`);
    await load();
  };

  const toggle = (scope: string) =>
    setScopes((prev) => (prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]));

  return (
    <SectionCard title={t(AGENT_TOKENS_TEXT.title)} description={t(AGENT_TOKENS_TEXT.description)} icon={IconRobot}>
      <div className="agent-tokens__row">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t(AGENT_TOKENS_TEXT.namePlaceholder)}
          aria-label={t(AGENT_TOKENS_TEXT.namePlaceholder)}
        />
        <button type="button" className="btn-primary" onClick={() => void create()} disabled={!name.trim() || !scopes.length}>
          {t(AGENT_TOKENS_TEXT.create)}
        </button>
      </div>
      <div className="agent-tokens__scopes">
        {AGENT_TOKENS_TEXT.scopes.map((scope) => (
          <label key={scope.value}>
            <input type="checkbox" checked={scopes.includes(scope.value)} onChange={() => toggle(scope.value)} />{' '}
            {t(scope.label)}
          </label>
        ))}
      </div>
      {created && (
        <p>
          {t(AGENT_TOKENS_TEXT.copyHint)}
          <span className="agent-tokens__token">{created}</span>
        </p>
      )}
      <p>{AGENT_TOKENS_TEXT.mcpHint}</p>
      <div className="agent-tokens__list">
        {tokens.map((token) => (
          <div key={token.id} className="agent-tokens__row">
            <span>
              {token.name} · <span dir="ltr">{token.prefix}…</span> · {token.scopes.join(', ')}
              {token.revokedAt ? ` · ${t(AGENT_TOKENS_TEXT.revoked)}` : ''}
            </span>
            {!token.revokedAt && (
              <button type="button" className="btn-secondary" onClick={() => void revoke(token.id)}>
                {t(AGENT_TOKENS_TEXT.revoke)}
              </button>
            )}
          </div>
        ))}
      </div>
    </SectionCard>
  );
};

export default AgentTokensSection;
