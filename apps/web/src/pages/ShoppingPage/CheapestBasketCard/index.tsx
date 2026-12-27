import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../../lib/api';
import { t } from '../../../lib/i18n';
import { TEXT } from './constants';
import './style.scss';

interface StoreBasket { chain: string; store: string; address: string; distanceKm: number; total: number; matchedItems: number; totalItems: number; navigationUrl: string; }
interface BasketResponse { data: { available: boolean; stores: StoreBasket[] } }

const CheapestBasketCard = () => {
  const [state, setState] = useState<'idle' | 'loading' | 'denied' | 'unavailable' | 'done'>('idle');
  const [stores, setStores] = useState<StoreBasket[]>([]);
  const startedRef = useRef(false);
  const check = useCallback(() => {
    if (!navigator.geolocation) { setState('denied'); return; }
    setState('loading');
    navigator.geolocation.getCurrentPosition(async (position) => {
      try {
        const latitude = Math.round(position.coords.latitude * 100) / 100;
        const longitude = Math.round(position.coords.longitude * 100) / 100;
        const response = await api.post<BasketResponse>('/api/v1/shopping/cheapest-basket', { latitude, longitude });
        setStores(response.data.stores);
        setState(response.data.available ? 'done' : 'unavailable');
      } catch { setState('unavailable'); }
    }, () => setState('denied'), { timeout: 10000 });
  }, []);
  useEffect(() => {
    if (startedRef.current || !navigator.permissions) return;
    startedRef.current = true;
    let status: PermissionStatus | undefined;
    const onChange = () => { if (status?.state === 'granted') check(); };
    navigator.permissions.query({ name: 'geolocation' }).then((result) => {
      status = result;
      if (result.state === 'granted') check();
      result.addEventListener('change', onChange);
    }).catch(() => undefined);
    return () => status?.removeEventListener('change', onChange);
  }, [check]);
  const best = stores[0];
  return (
    <section className="cheapest-basket" aria-label={t(TEXT.title)}>
      <h2>{t(TEXT.title)}</h2>
      {state === 'done' && best ? (<>
        <p>{best.chain} {best.store} · {best.address} · {best.distanceKm} {t('ק״מ')}</p>
        <p className="total">₪{best.total.toFixed(0)} <small>{t(TEXT.total)}</small></p>
        <p>{t(TEXT.matched, [best.matchedItems, best.totalItems])} · {t(TEXT.updated)}</p>
        <div className="others">{stores.slice(1, 3).map((s) => <span key={`${s.chain}-${s.store}`}>{s.chain} ₪{s.total.toFixed(0)}</span>)}</div>
        <a href={best.navigationUrl} target="_blank" rel="noreferrer">{t(TEXT.navigate)}</a>
      </>) : (<>
        <p>{state === 'denied' ? t(TEXT.denied) : state === 'unavailable' ? t(TEXT.unavailable) : t(TEXT.prompt)}</p>
        <button type="button" onClick={check} disabled={state === 'loading'}>{state === 'loading' ? t(TEXT.loading) : t(TEXT.button)}</button>
      </>)}
    </section>
  );
};
export default CheapestBasketCard;
