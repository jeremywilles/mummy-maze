import { CHAPTERS } from '../campaign/chapters.js';
import { LEVELS } from '../campaign/levels.generated.js';
import type { CampaignLevel } from '../campaign/plan.js';
import { openLevels, type Progress } from '../game/progress.js';
import { el, toggle } from './dom.js';
import { logo } from './logo.js';
import type { Settings } from './storage.js';

export type MapOptions = {
  progress: Progress;
  settings: Settings;
  onPlay: (id: string) => void;
  onSettings: (settings: Settings) => void;
};

/** The level select: a stepped pyramid climbed from the bottom tier to the capstone. */
export function mapScreen({ progress, settings, onPlay, onSettings }: MapOptions): HTMLElement {
  const ids = LEVELS.map((l) => l.id);
  const open = settings.openAll ? new Set(ids) : openLevels(ids, progress);
  const nextId = ids.find((id) => !progress[id]);
  const cleared = ids.filter((id) => progress[id]).length;
  const atPar = LEVELS.filter((l) => progress[l.id] && progress[l.id]!.bestMoves <= l.parMoves).length;

  const caption = el('p', { class: 'map-caption', 'aria-live': 'polite' });
  const describe = (level: CampaignLevel | undefined) => {
    if (!level) {
      caption.textContent = 'Every chamber is cleared. The pyramid is yours.';
      return;
    }
    const best = progress[level.id];
    caption.replaceChildren(
      el('strong', {}, `${LEVELS.indexOf(level) + 1}. ${level.name}`),
      ` · par ${level.parMoves}${best ? ` · your best ${best.bestMoves}` : ''}${open.has(level.id) ? '' : ' · locked'}`,
    );
  };
  const upNext = LEVELS.find((l) => l.id === nextId);
  describe(upNext);

  const block = (level: CampaignLevel): HTMLButtonElement => {
    const number = LEVELS.indexOf(level) + 1;
    const record = progress[level.id];
    const par = record && record.bestMoves <= level.parMoves;
    const state = !open.has(level.id) ? 'locked' : par ? 'par' : record ? 'cleared' : 'open';
    const label = { locked: 'locked', par: 'cleared at par', cleared: 'cleared', open: 'not cleared yet' }[state];
    const node = el('button', {
      type: 'button',
      class: `block ${state}${level.id === nextId ? ' next' : ''}`,
      'aria-label': `Chamber ${number}, ${level.name}, ${label}`,
      'aria-disabled': String(state === 'locked'),
      onclick: () => (state === 'locked' ? describe(level) : onPlay(level.id)),
      onpointerenter: () => describe(level),
      onfocus: () => describe(level),
      onpointerleave: () => describe(upNext),
    }, String(number));
    return node;
  };

  const tiers = CHAPTERS.map((chapter) =>
    el('section', { class: 'tier', 'aria-label': chapter.title },
      el('h2', {}, chapter.title),
      el('div', { class: 'blocks' }, ...LEVELS.filter((l) => l.chapter === chapter.id).map(block)),
    ),
  );

  const title = el('h1', { class: 'title' });
  title.innerHTML = logo();
  return el('main', { class: 'map' },
    el('div', { class: 'sky', 'aria-hidden': 'true' }),
    title,
    el('div', { class: 'pyramid' },
      el('div', { class: `capstone${cleared === LEVELS.length ? ' lit' : ''}`, 'aria-hidden': 'true' }),
      ...tiers.reverse(),
    ),
    el('footer', { class: 'map-footer' },
      caption,
      el('p', { class: 'map-totals' }, `${cleared} of ${LEVELS.length} cleared · ${atPar} at par`),
      toggle('Open every chamber', settings.openAll, (openAll) => onSettings({ ...settings, openAll })),
    ),
  );
}
