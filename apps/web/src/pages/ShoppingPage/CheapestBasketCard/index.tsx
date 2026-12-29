import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { IconBrandApple, IconBrandGoogleMaps, IconBrandWaze } from '@tabler/icons-react';
import type { ListResponse, ShoppingItem } from '../../../lib/types';
import Modal from '../../../components/ui/Modal';
import { api } from '../../../lib/api';
import { t } from '../../../lib/i18n';
import LocationPermissionModal from './LocationPermissionModal';
import { basketTapAction, type LocationPermission } from './permission';
import { NAV_APPS, TEXT } from './constants';
import './style.scss';

interface BasketItemPrice { name: string; matchedName: string | null; price: number | null; }
interface StoreBasket { chain: string; store: string; address: string; distanceKm: number; total: number; matchedItems: number; totalItems: number; navigationUrl: string; items: BasketItemPrice[]; }
interface BasketResponse { data: { available: boolean; stores: StoreBasket[] } }

const NAV_ICONS = { Waze: IconBrandWaze, 'Google Maps': IconBrandGoogleMaps, 'Apple Maps': IconBrandApple } as const;
const REMOVED_KEY = 'cheapest-basket-removed-stores';
const storeKey = (store: StoreBasket) => `${store.chain}|${store.store}|${store.address}`;
const loadRemoved = (): string[] => {
  try { const parsed: unknown = JSON.parse(localStorage.getItem(REMOVED_KEY) ?? '[]'); return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : []; } catch { return []; }
};

const fetchItems = async (): Promise<ShoppingItem[]> => {
  const response = await api.get<ListResponse<ShoppingItem>>('/api/v1/shopping');
  return response.data;
};

const CheapestBasketCard = () => {
  const [state, setState] = useState<'idle' | 'loading' | 'denied' | 'unavailable' | 'done'>('idle');
  const [stores, setStores] = useState<StoreBasket[]>([]);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [removed, setRemoved] = useState<string[]>(loadRemoved);
  const [permission, setPermission] = useState<LocationPermission>('unknown');
  const [permissionModal, setPermissionModal] = useState<'ask' | 'blocked' | null>(null);
  const [checkingPermission, setCheckingPermission] = useState(false);
  const startedRef = useRef(false);
  const sequenceRef = useRef(0);
  const hasCheckedRef = useRef(false);
  const checkedSignatureRef = useRef<string | null>(null);
  const { data: items } = useQuery({ queryKey: ['shopping'], queryFn: fetchItems });
  const signature = items
    ? items.filter((item) => !item.isBought).map((item) => `${item.id}:${item.name}:${item.quantity ?? ''}`).join('|')
    : null;
  const signatureRef = useRef<string | null>(null);
  signatureRef.current = signature;
  const check = useCallback((silent = false, showBlocked = false) => {
    if (!navigator.geolocation) { setPermission('denied'); setState('denied'); if (showBlocked) setPermissionModal('blocked'); return; }
    const sequence = ++sequenceRef.current;
    const signatureAtStart = signatureRef.current;
    if (silent) setRefreshing(true); else setState('loading');
    navigator.geolocation.getCurrentPosition(async (position) => {
      setPermission('granted');
      try {
        const latitude = Math.round(position.coords.latitude * 100) / 100;
        const longitude = Math.round(position.coords.longitude * 100) / 100;
        const response = await api.post<BasketResponse>('/api/v1/shopping/cheapest-basket', { latitude, longitude });
        if (sequence !== sequenceRef.current) return;
        hasCheckedRef.current = true;
        checkedSignatureRef.current = signatureAtStart;
        setStores(response.data.stores);
        setState(response.data.available ? 'done' : 'unavailable');
      } catch {
        if (sequence !== sequenceRef.current) return;
        if (!silent) setState('unavailable');
      } finally {
        if (sequence === sequenceRef.current) setRefreshing(false);
      }
    }, (error) => {
      if (sequence !== sequenceRef.current) return;
      setRefreshing(false);
      setState('denied');
      if (error.code === error.PERMISSION_DENIED) {
        setPermission('denied');
        if (showBlocked) setPermissionModal('blocked');
      }
    }, { timeout: 10000, maximumAge: 60000 });
  }, []);
  useEffect(() => {
    if (signature === null || !hasCheckedRef.current) return;
    if (signature === checkedSignatureRef.current) return;
    if (state !== 'done' && state !== 'unavailable') return;
    const timer = window.setTimeout(() => check(true), 700);
    return () => window.clearTimeout(timer);
  }, [signature, state, check]);
  useEffect(() => {
    if (startedRef.current || !navigator.permissions) return;
    startedRef.current = true;
    let status: PermissionStatus | undefined;
    const onChange = () => {
      if (!status) return;
      setPermission(status.state);
      if (status.state === 'granted') { setPermissionModal(null); check(); }
    };
    navigator.permissions.query({ name: 'geolocation' }).then((result) => {
      status = result;
      setPermission(result.state);
      if (result.state === 'granted') check();
      result.addEventListener('change', onChange);
    }).catch(() => undefined);
    return () => status?.removeEventListener('change', onChange);
  }, [check]);
  const visibleStores = stores.filter((store) => !removed.includes(storeKey(store)));
  const removeStore = (store: StoreBasket) => setRemoved((prev) => { const next = [...prev, storeKey(store)]; localStorage.setItem(REMOVED_KEY, JSON.stringify(next)); return next; });
  const restoreStores = () => { localStorage.removeItem(REMOVED_KEY); setRemoved([]); };
  const queryPermission = async (): Promise<LocationPermission | null> => {
    if (!navigator.permissions) return null;
    try {
      const result = await navigator.permissions.query({ name: 'geolocation' });
      setPermission(result.state);
      return result.state;
    } catch {
      return null;
    }
  };
  const onFindTap = async () => {
    setCheckingPermission(true);
    const current = await queryPermission();
    setCheckingPermission(false);
    const action = basketTapAction(current ?? permission);
    if (action === 'check') check(false, true);
    else setPermissionModal(action);
  };
  const onAllowTap = () => {
    setPermissionModal(null);
    check(false, true);
  };
  const onRetryTap = async () => {
    setCheckingPermission(true);
    const current = await queryPermission();
    setCheckingPermission(false);
    if (current === null || basketTapAction(current) !== 'blocked') {
      setPermissionModal(null);
      check(false, true);
    }
  };
  const best = visibleStores[0];
  const navQuery = best ? `${best.chain} ${best.store} ${best.address}` : '';
  return (
    <section className="cheapest-basket" aria-label={t(TEXT.title)} onClick={() => { if (state === 'done' && best) setDetailsOpen(true); }}>
      <h2>{t(TEXT.title)}</h2>
      {state === 'done' && best ? (<>
        <p>{best.chain} {best.store} · {best.address} · {best.distanceKm} {t('ק״מ')}</p>
        <p className="total">₪{best.total.toFixed(0)} <small>{t(best.matchedItems === best.totalItems ? TEXT.total : TEXT.partialTotal)}</small></p>
        <p>{t(TEXT.matched, [best.matchedItems, best.totalItems])} · {refreshing ? t(TEXT.loading) : t(TEXT.updated)}</p>
        <div className="others">{visibleStores.slice(1, 3).map((s) => <span key={`${s.chain}-${s.store}`}>{s.chain} ₪{s.total.toFixed(0)} ({s.matchedItems}/{s.totalItems})</span>)}</div>
        <div className="actions">
          <button type="button" onClick={(event) => { event.stopPropagation(); setNavOpen(true); }}>{t(TEXT.navigate)}</button>
          <button type="button" className="ghost" onClick={(event) => { event.stopPropagation(); setDetailsOpen(true); }}>{t(TEXT.details)}</button>
        </div>
      </>) : state === 'done' && stores.length > 0 ? (<>
        <p>{t(TEXT.allRemoved)}</p>
        <button type="button" onClick={(event) => { event.stopPropagation(); restoreStores(); }}>{t(TEXT.restoreStores)}</button>
      </>) : (<>
        <p>{state === 'denied' ? t(TEXT.denied) : state === 'unavailable' ? t(TEXT.unavailable) : t(TEXT.prompt)}</p>
        <button type="button" onClick={(event) => { event.stopPropagation(); void onFindTap(); }} disabled={state === 'loading' || checkingPermission} aria-busy={state === 'loading' || checkingPermission}>
          {state === 'loading' || checkingPermission ? <span className="basket-spinner" aria-hidden="true" /> : null}
          {checkingPermission ? t(TEXT.checkingPermission) : state === 'loading' ? t(TEXT.loading) : t(TEXT.button)}
        </button>
      </>)}
      <div onClick={(event) => event.stopPropagation()}><Modal open={detailsOpen} title={t(TEXT.details)} onClose={() => setDetailsOpen(false)}>
        <div className="basket-details">
          {visibleStores.map((store) => (
            <article key={`${store.chain}-${store.store}-${store.address}`}>
              <header>
                <strong>{store.chain} {store.store}</strong>
                <span>₪{store.total.toFixed(0)} · {store.matchedItems}/{store.totalItems} · {store.distanceKm} {t('ק״מ')}</span>
              </header>
              <p>{store.address}</p>
              <button type="button" className="remove-store" onClick={() => removeStore(store)}>{t(TEXT.removeStore)}</button>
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
          {removed.length > 0 ? <button type="button" className="restore-stores" onClick={restoreStores}>{t(TEXT.restoreStores)}</button> : null}
        </div>
      </Modal></div>
      <div onClick={(event) => event.stopPropagation()}><Modal open={navOpen} title={t(TEXT.navigateWith)} onClose={() => setNavOpen(false)}>
        <div className="nav-apps">
          {NAV_APPS.map((app) => {
            const Icon = NAV_ICONS[app.name];
            return (
              <a key={app.name} href={app.url(navQuery)} target="_blank" rel="noreferrer" aria-label={app.name} title={app.name} onClick={() => setNavOpen(false)}>
                <Icon size={40} aria-hidden="true" />
              </a>
            );
          })}
        </div>
      </Modal></div>
      <div onClick={(event) => event.stopPropagation()}>
        <LocationPermissionModal
          mode={permissionModal}
          checking={checkingPermission}
          onAllow={onAllowTap}
          onRetry={() => void onRetryTap()}
          onClose={() => setPermissionModal(null)}
        />
      </div>
    </section>
  );
};
export default CheapestBasketCard;
