import { useCallback, useEffect, useRef, useState } from 'react';
import Modal from '../../../components/ui/Modal';
import { api } from '../../../lib/api';
import { t } from '../../../lib/i18n';
import { NAV_APPS, TEXT } from './constants';
import './style.scss';

interface BasketItemPrice { name: string; matchedName: string | null; price: number | null; }
interface StoreBasket { chain: string; store: string; address: string; distanceKm: number; total: number; matchedItems: number; totalItems: number; navigationUrl: string; items: BasketItemPrice[]; }
interface BasketResponse { data: { available: boolean; stores: StoreBasket[] } }

const CheapestBasketCard = () => {
  const [state, setState] = useState<'idle' | 'loading' | 'denied' | 'unavailable' | 'done'>('idle');
  const [stores, setStores] = useState<StoreBasket[]>([]);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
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
  const navQuery = best ? `${best.chain} ${best.store} ${best.address}` : '';
  return (
    <section className="cheapest-basket" aria-label={t(TEXT.title)} onClick={() => { if (state === 'done' && best) setDetailsOpen(true); }}>
      <h2>{t(TEXT.title)}</h2>
      {state === 'done' && best ? (<>
        <p>{best.chain} {best.store} · {best.address} · {best.distanceKm} {t('ק״מ')}</p>
        <p className="total">₪{best.total.toFixed(0)} <small>{t(best.matchedItems === best.totalItems ? TEXT.total : TEXT.partialTotal)}</small></p>
        <p>{t(TEXT.matched, [best.matchedItems, best.totalItems])} · {t(TEXT.updated)}</p>
        <div className="others">{stores.slice(1, 3).map((s) => <span key={`${s.chain}-${s.store}`}>{s.chain} ₪{s.total.toFixed(0)} ({s.matchedItems}/{s.totalItems})</span>)}</div>
        <div className="actions">
          <button type="button" onClick={(event) => { event.stopPropagation(); setNavOpen(true); }}>{t(TEXT.navigate)}</button>
          <button type="button" className="ghost" onClick={(event) => { event.stopPropagation(); setDetailsOpen(true); }}>{t(TEXT.details)}</button>
        </div>
      </>) : (<>
        <p>{state === 'denied' ? t(TEXT.denied) : state === 'unavailable' ? t(TEXT.unavailable) : t(TEXT.prompt)}</p>
        <button type="button" onClick={check} disabled={state === 'loading'}>{state === 'loading' ? t(TEXT.loading) : t(TEXT.button)}</button>
      </>)}
      <div onClick={(event) => event.stopPropagation()}><Modal open={detailsOpen} title={t(TEXT.details)} onClose={() => setDetailsOpen(false)}>
        <div className="basket-details">
          {stores.map((store) => (
            <article key={`${store.chain}-${store.store}-${store.address}`}>
              <header>
                <strong>{store.chain} {store.store}</strong>
                <span>₪{store.total.toFixed(0)} · {store.matchedItems}/{store.totalItems} · {store.distanceKm} {t('ק״מ')}</span>
              </header>
              <p>{store.address}</p>
              <ul>
                {(store.items ?? []).map((item, index) => (
                  <li key={`${item.name}-${index}`}>
                    <span>{item.name}{item.matchedName && item.matchedName !== item.name ? <small>{item.matchedName}</small> : null}</span>
                    <strong>{item.price === null ? t(TEXT.notFound) : `₪${item.price.toFixed(2)}`}</strong>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </Modal></div>
      <div onClick={(event) => event.stopPropagation()}><Modal open={navOpen} title={t(TEXT.navigateWith)} onClose={() => setNavOpen(false)}>
        <div className="nav-apps">
          {NAV_APPS.map((app) => (
            <a key={app.name} href={app.url(navQuery)} target="_blank" rel="noreferrer" onClick={() => setNavOpen(false)}>{app.name}</a>
          ))}
        </div>
      </Modal></div>
    </section>
  );
};
export default CheapestBasketCard;
