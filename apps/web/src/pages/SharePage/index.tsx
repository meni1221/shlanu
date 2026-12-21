import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { IconCheckbox, IconShoppingCart } from '@tabler/icons-react';
import AuthCard from '../../components/layout/AuthCard';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import { useAuth } from '../../hooks/useAuth';
import { useSeo } from '../../hooks/useSeo';
import { useToast } from '../../hooks/useToast';
import { api } from '../../lib/api';
import { errorMessage } from '../../lib/errorMessage';
import { parseSharedContent, shoppingNameFromShare } from '../../lib/shareTarget';
import { SHARE_PAGE_TEXT } from './constants';
import './style.scss';

/**
 * The Web Share Target screen: text shared from another app (WhatsApp, a
 * browser, …) into the installed PWA lands here as query params. The user
 * reviews and edits it, then saves it as a task or a shopping item through
 * the regular authenticated API — sharing never writes anything by itself.
 *
 * Signed-out visitors keep their text: the sign-in links carry the share
 * back here (see `postAuthDestination`), so nothing is lost on the way.
 */
const SharePage = () => {
  useSeo({ title: SHARE_PAGE_TEXT.title, noIndex: true });

  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const shared = parseSharedContent(searchParams);
  const [title, setTitle] = useState(shared.title);
  const [description, setDescription] = useState(shared.description);

  const addTask = useMutation({
    mutationFn: () =>
      api.post('/api/v1/tasks', {
        title: title.trim(),
        description: description.trim() || undefined,
        priority: 'MEDIUM',
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(SHARE_PAGE_TEXT.taskCreated);
      navigate('/app/tasks');
    },
    onError: (error) => toast.error(SHARE_PAGE_TEXT.taskFailed, errorMessage(error)),
  });

  const addShopping = useMutation({
    mutationFn: () =>
      api.post('/api/v1/shopping', {
        name: shoppingNameFromShare({ title, description }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['shopping'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(SHARE_PAGE_TEXT.shoppingCreated);
      navigate('/app/shopping');
    },
    onError: (error) => toast.error(SHARE_PAGE_TEXT.shoppingFailed, errorMessage(error)),
  });

  const isBusy = addTask.isPending || addShopping.isPending;
  const canSave = title.trim().length > 0 && !isBusy;
  const shareBack = encodeURIComponent(`/share?${searchParams.toString()}`);

  const content = () => {
    if (authLoading) {
      return (
        <div className="share-page__loading">
          <LoadingSpinner size="lg" />
        </div>
      );
    }

    if (!shared.title) {
      return (
        <>
          <p className="mb-6 text-center text-sm text-ink-secondary">{SHARE_PAGE_TEXT.empty}</p>
          <Link to="/app" className="btn-primary w-full">
            {SHARE_PAGE_TEXT.backHome}
          </Link>
        </>
      );
    }

    if (!isAuthenticated) {
      return (
        <>
          <p className="mb-4 rounded-4 bg-canvas p-3 text-sm text-ink">{shared.title}</p>
          <p className="mb-6 text-center text-sm text-ink-secondary">
            {SHARE_PAGE_TEXT.signInFirst}
          </p>
          <div className="share-page__actions">
            <Link to={`/login?share=${shareBack}`} className="btn-primary w-full">
              {SHARE_PAGE_TEXT.signIn}
            </Link>
            <Link to={`/register?share=${shareBack}`} className="btn-secondary w-full">
              {SHARE_PAGE_TEXT.register}
            </Link>
          </div>
        </>
      );
    }

    return (
      <>
        <label className="mb-1 block text-sm font-medium text-ink" htmlFor="share-title">
          {SHARE_PAGE_TEXT.textLabel}
        </label>
        <input
          id="share-title"
          className="input mb-4 w-full"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <label className="mb-1 block text-sm font-medium text-ink" htmlFor="share-description">
          {SHARE_PAGE_TEXT.descriptionLabel}
        </label>
        <textarea
          id="share-description"
          className="input mb-6 w-full"
          rows={3}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
        <div className="share-page__actions">
          <button
            type="button"
            className="btn-primary w-full"
            disabled={!canSave}
            onClick={() => addTask.mutate()}
          >
            <IconCheckbox className="share-page__icon" aria-hidden="true" />
            {SHARE_PAGE_TEXT.addTask}
          </button>
          <button
            type="button"
            className="btn-secondary w-full"
            disabled={!canSave}
            onClick={() => addShopping.mutate()}
          >
            <IconShoppingCart className="share-page__icon" aria-hidden="true" />
            {SHARE_PAGE_TEXT.addShopping}
          </button>
        </div>
      </>
    );
  };

  return (
    <AuthCard title={SHARE_PAGE_TEXT.title} subtitle={SHARE_PAGE_TEXT.subtitle} error="">
      {content()}
    </AuthCard>
  );
};

export default SharePage;
