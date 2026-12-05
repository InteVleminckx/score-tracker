import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useUsers } from '../contexts/UsersContext';
import { useGame } from '../contexts/GameContext';
import { useI18n } from '../i18n/I18nContext';
import { PlayerPicker } from '../components/PlayerPicker';
import { getGameTypeDefinition } from '../games/registry';
import { BackIcon } from '../components/icons';

export function NewGamePage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { gameTypeId } = useParams<{ gameTypeId: string }>();
  const { users, addUser } = useUsers();
  const { createGame, loading } = useGame();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);

  const def = gameTypeId ? getGameTypeDefinition(gameTypeId) : undefined;
  const [variant, setVariant] = useState<string | null>(def?.variants?.[0]?.id ?? null);
  if (!gameTypeId || !def) {
    // Unknown, or a dev-only game type opened in a build where it isn't registered.
    return <Navigate to="/" replace />;
  }

  const toggle = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleAddPlayer = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const user = await addUser(newName);
    setNewName('');
    setSelectedIds((prev) => [...prev, user.id]);
  };

  const minPlayers = def.requiredPlayers ?? 2;
  const maxPlayers = def.requiredPlayers ?? def.maxPlayers ?? Infinity;
  const validCount = selectedIds.length >= minPlayers && selectedIds.length <= maxPlayers;
  const countHint = def.requiredPlayers
    ? t('newGame.needExactPlayers', { count: def.requiredPlayers })
    : def.maxPlayers
      ? t('newGame.needPlayersRange', { min: minPlayers, max: def.maxPlayers })
      : t('newGame.needTwoPlayers');

  const start = async () => {
    setBusy(true);
    try {
      const players = selectedIds.map((id) => users.find((u) => u.id === id)!);
      const id = await createGame(gameTypeId, players, variant);
      navigate(`/game/${id}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <Link
        to="/"
        aria-label={t('common.back')}
        className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 dark:text-slate-400"
      >
        <BackIcon className="h-5 w-5" />
        {t('common.back')}
      </Link>
      <h1 className="text-xl font-semibold">{t(def.nameKey)}</h1>

      {def.variants && (
        <div className="space-y-2">
          <p className="text-sm text-slate-500">{t('newGame.selectVariant')}</p>
          <div className="grid grid-cols-2 gap-3">
            {def.variants.map((v) => (
              <button
                key={v.id}
                type="button"
                disabled={busy}
                onClick={() => setVariant(v.id)}
                className={`rounded-xl border px-4 py-4 text-base font-medium transition active:scale-95 disabled:opacity-50 ${
                  variant === v.id
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-slate-300 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                }`}
              >
                {t(v.nameKey)}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <p className="text-sm text-slate-500">{t('newGame.selectPlayers')}</p>
        <p className="text-xs text-slate-400">{t('newGame.orderHint')}</p>
        <PlayerPicker players={users} selectedIds={selectedIds} disabled={busy} onSelect={toggle} />
      </div>

      <form onSubmit={handleAddPlayer} className="flex gap-2">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder={t('newGame.addNewPlayer')}
          className="flex-1 rounded-lg border border-slate-300 px-3 py-3 text-base dark:border-slate-700 dark:bg-slate-800"
        />
        <button
          type="submit"
          disabled={!newName.trim()}
          className="rounded-lg bg-slate-200 px-4 py-3 font-medium disabled:opacity-50 dark:bg-slate-800"
        >
          +
        </button>
      </form>

      {!validCount && (
        <p className="text-center text-sm text-amber-600 dark:text-amber-400">
          {countHint}
        </p>
      )}

      <button
        type="button"
        onClick={() => void start()}
        disabled={!validCount || busy || loading}
        className="w-full rounded-xl bg-indigo-600 px-4 py-4 text-lg font-semibold text-white disabled:opacity-40"
      >
        {t('newGame.start')}
      </button>
    </div>
  );
}
