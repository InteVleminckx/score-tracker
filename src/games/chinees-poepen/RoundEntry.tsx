import { useState } from 'react';
import { useGame } from '../../contexts/GameContext';
import { useI18n } from '../../i18n/I18nContext';
import { PlayerPicker } from '../../components/PlayerPicker';
import { ChevronDownIcon } from '../../components/icons';
import type { GameAction } from '../types';
import type { RoundEntryProps } from '../uiTypes';
import { HeartsKingAction, PlaceBidAction, RecordTricksAction } from './actions';
import { forbiddenLastBid, HEARTS_KING_PENALTY, type RoundSpec } from './rules';
import {
  currentPhase,
  currentRoundSpec,
  currentTurnOrder,
  nextPlayerId,
  sumValues,
  totalRounds,
  type ChineesPoepenGameState,
  type ChineesPoepenRoundRecord,
} from './state';

type Players = RoundEntryProps['players'];

function nameOf(players: Players, id: string): string {
  return players.find((p) => p.id === id)?.name ?? id;
}

/**
 * Per round: go around the table asking each player's bid (turn order
 * rotates with the dealer), then go around again for the tricks they
 * actually took. King of Hearts rounds (extended version) just ask who got it.
 */
export function RoundEntry({ players }: RoundEntryProps) {
  const { t } = useI18n();
  const { rawState, dispatch } = useGame();
  const [busy, setBusy] = useState(false);

  if (!rawState) return null;
  const state = rawState as ChineesPoepenGameState;
  const spec = currentRoundSpec(state);
  const phase = currentPhase(state);
  if (phase === 'done' || !spec) return <RoundLog players={players} rounds={state.rounds} />;

  const roundNumber = state.rounds.length + 1;
  const submit = async (action: GameAction) => {
    setBusy(true);
    try {
      await dispatch(action);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <RoundHeader players={players} state={state} spec={spec} />
      {phase === 'heartsKing' ? (
        <PlayerPicker
          title={t('chineesPoepen.whoHasHeartsKing')}
          players={players}
          disabled={busy}
          onSelect={(id) => void submit(new HeartsKingAction(roundNumber, id))}
        />
      ) : (
        <TrickRoundEntry
          players={players}
          state={state}
          cards={spec.kind === 'tricks' ? spec.cards : 0}
          busy={busy}
          onSubmit={submit}
        />
      )}
      <RoundLog players={players} rounds={state.rounds} />
    </div>
  );
}

/** "Round 3 of 15 · 3 cards · Anna starts". */
function RoundHeader({ players, state, spec }: { players: Players; state: ChineesPoepenGameState; spec: RoundSpec }) {
  const { t } = useI18n();
  const starter = nameOf(players, currentTurnOrder(state)[0]);
  const detail =
    spec.kind === 'heartsKing'
      ? t('chineesPoepen.heartsKingRound')
      : t(spec.cards === 1 ? 'chineesPoepen.oneCard' : 'chineesPoepen.cards', { count: spec.cards });

  return (
    <div className="rounded-xl bg-slate-100 px-4 py-3 text-center dark:bg-slate-800">
      <p className="text-base font-semibold">
        {t('chineesPoepen.roundOf', { number: state.rounds.length + 1, total: totalRounds(state) })} · {detail}
      </p>
      {spec.kind === 'tricks' && (
        <p className="text-sm text-slate-500 dark:text-slate-400">{t('chineesPoepen.starts', { name: starter })}</p>
      )}
    </div>
  );
}

interface TrickRoundEntryProps {
  players: Players;
  state: ChineesPoepenGameState;
  cards: number;
  busy: boolean;
  onSubmit: (action: GameAction) => Promise<void>;
}

/** Number-button entry for the current player's bid or actual tricks, plus the table so far. */
function TrickRoundEntry({ players, state, cards, busy, onSubmit }: TrickRoundEntryProps) {
  const { t } = useI18n();
  const currentId = nextPlayerId(state);
  if (!currentId) return null;

  const roundNumber = state.rounds.length + 1;
  const name = nameOf(players, currentId);
  const bidding = currentPhase(state) === 'bidding';
  const entered = bidding ? state.currentBids : state.currentTricks;
  const isLast = Object.keys(entered).length === state.playerIds.length - 1;

  const forbidden = bidding && isLast ? forbiddenLastBid(cards, sumValues(state.currentBids)) : null;
  const remaining = cards - sumValues(state.currentTricks);
  const isDisabled = bidding
    ? (v: number) => v === forbidden
    : (v: number) => v > remaining || (isLast && v !== remaining);

  return (
    <div className="space-y-3">
      <p className="text-center text-lg font-medium">
        {t(bidding ? 'chineesPoepen.askBid' : 'chineesPoepen.askTricks', { name })}
      </p>
      <NumberGrid
        max={cards}
        disabled={busy}
        isDisabled={isDisabled}
        onPick={(v) =>
          void onSubmit(
            bidding
              ? new PlaceBidAction(roundNumber, currentId, v)
              : new RecordTricksAction(roundNumber, currentId, v),
          )
        }
      />
      {forbidden !== null && (
        <p className="text-center text-sm text-amber-600 dark:text-amber-400">
          {t('chineesPoepen.forbiddenBid', { name, count: forbidden })}
        </p>
      )}
      <EntriesTable players={players} state={state} cards={cards} currentId={currentId} />
    </div>
  );
}

interface NumberGridProps {
  max: number;
  disabled: boolean;
  isDisabled: (value: number) => boolean;
  onPick: (value: number) => void;
}

/** Tap targets for 0..max; values that would break a rule are greyed out. */
function NumberGrid({ max, disabled, isDisabled, onPick }: NumberGridProps) {
  const values = Array.from({ length: max + 1 }, (_, i) => i);
  return (
    <div className="grid grid-cols-4 gap-3">
      {values.map((v) => (
        <button
          key={v}
          type="button"
          disabled={disabled || isDisabled(v)}
          onClick={() => onPick(v)}
          className="rounded-xl border border-slate-300 bg-white px-4 py-4 text-lg font-semibold text-slate-900 transition active:scale-95 disabled:opacity-30 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          {v}
        </button>
      ))}
    </div>
  );
}

interface EntriesTableProps {
  players: Players;
  state: ChineesPoepenGameState;
  cards: number;
  currentId: string;
}

/** This round's bids (and tricks, once counting) in turn order, with the running totals. */
function EntriesTable({ players, state, cards, currentId }: EntriesTableProps) {
  const { t } = useI18n();
  const counting = currentPhase(state) === 'tricks';
  const show = (record: Record<string, number>, id: string) => (id in record ? record[id] : '–');

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 text-sm dark:border-slate-800">
      <div className="flex justify-between bg-slate-50 px-4 py-1.5 text-xs font-medium text-slate-500 dark:bg-slate-900 dark:text-slate-400">
        <span />
        <span className="flex gap-6">
          <span className="w-12 text-right">{t('chineesPoepen.said')}</span>
          {counting && <span className="w-12 text-right">{t('chineesPoepen.got')}</span>}
        </span>
      </div>
      <ul className="divide-y divide-slate-200 dark:divide-slate-800">
        {currentTurnOrder(state).map((id) => (
          <li
            key={id}
            className={`flex justify-between px-4 py-1.5 ${id === currentId ? 'bg-indigo-50 font-semibold dark:bg-indigo-950/40' : ''}`}
          >
            <span>{nameOf(players, id)}</span>
            <span className="flex gap-6 tabular-nums">
              <span className="w-12 text-right">{show(state.currentBids, id)}</span>
              {counting && <span className="w-12 text-right">{show(state.currentTricks, id)}</span>}
            </span>
          </li>
        ))}
      </ul>
      <p className="bg-slate-50 px-4 py-1.5 text-center text-xs text-slate-500 dark:bg-slate-900 dark:text-slate-400">
        {t('chineesPoepen.totalSaid', { total: sumValues(state.currentBids), cards })}
      </p>
    </div>
  );
}

/** Collapsible list of played rounds, newest first, with each player's score change. */
function RoundLog({ players, rounds }: { players: Players; rounds: ChineesPoepenRoundRecord[] }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  if (rounds.length === 0) return null;

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between text-sm font-medium text-slate-500 dark:text-slate-400"
      >
        <span>
          {t('chineesPoepen.playedRounds')} ({rounds.length})
        </span>
        <ChevronDownIcon className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul className="space-y-1 text-sm">
          {[...rounds].reverse().map((r) => (
            <RoundLogItem key={r.roundNumber} players={players} round={r} />
          ))}
        </ul>
      )}
    </div>
  );
}

function RoundLogItem({ players, round }: { players: Players; round: ChineesPoepenRoundRecord }) {
  const { t } = useI18n();
  const title =
    round.spec.kind === 'heartsKing'
      ? `${t('chineesPoepen.heartsKingRound')} — ${nameOf(players, round.heartsKingPlayerId ?? '')} ${HEARTS_KING_PENALTY}`
      : t(round.spec.cards === 1 ? 'chineesPoepen.oneCard' : 'chineesPoepen.cards', { count: round.spec.cards });

  return (
    <li className="space-y-1.5 rounded-lg bg-slate-100 px-3 py-2 dark:bg-slate-800">
      <span className="font-medium">
        {t('round.roundNumber', { number: round.roundNumber })} · {title}
      </span>
      {round.spec.kind === 'tricks' && (
        <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
          {players.map((p) => {
            const delta = round.deltas[p.id] ?? 0;
            return (
              <span
                key={p.id}
                className={delta > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}
              >
                {p.name} {round.bids[p.id]}/{round.tricks[p.id]} ({delta > 0 ? '+' : ''}
                {delta})
              </span>
            );
          })}
        </div>
      )}
    </li>
  );
}
