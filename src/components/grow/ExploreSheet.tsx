import { useState } from 'react';
import { Check, Plus } from 'lucide-react';
import type { Pillar } from '@/types';
import { Chips, Sheet } from '@/components/ui/kit';
import { cn } from '@/lib/cn';
import { CATALOG, CATALOG_KINDS, PILLARS, PILLAR_LABEL, type CatalogItem, type CatalogKind } from '@/lib/catalog';
import { haptic } from '@/native/bridge';
import { addChallenge, addHabitFrom, addQuest, addVice, useData } from '@/store/data';
import { toast } from '@/store/toasts';
import { useUI, type GrowTab } from '@/store/ui';

const TAB_FOR: Record<CatalogKind, GrowTab> = { habit: 'habits', hobby: 'habits', vice: 'quit', challenge: 'challenges', quest: 'quests' };

/** The library: browse habits, hobbies, things to quit, challenges and side quests, add with one tap. */
export function ExploreSheet() {
  const open = useUI((s) => s.explore);
  const close = () => useUI.setState({ explore: null });
  return (
    <Sheet open={open != null} onClose={close} title="Explore">
      {open != null && <ExploreBody initial={(CATALOG_KINDS.some((k) => k.id === open) ? open : 'habit') as CatalogKind} />}
    </Sheet>
  );
}

function ExploreBody({ initial }: { initial: CatalogKind }) {
  const [kind, setKind] = useState<CatalogKind>(initial);
  const [pillar, setPillar] = useState<Pillar | 'all'>('all');
  const data = useData();
  const have = new Set(
    [...data.habits.map((h) => h.title), ...data.vices.map((v) => v.title), ...data.challenges.map((c) => c.title), ...data.quests.map((q) => q.title)].map((t) => t.toLowerCase()),
  );
  const items = CATALOG.filter((i) => i.kind === kind && (pillar === 'all' || i.pillar === pillar));
  const info = CATALOG_KINDS.find((k) => k.id === kind)!;

  const add = (item: CatalogItem) => {
    if (item.kind === 'habit') addHabitFrom({ title: item.title, pillar: item.pillar });
    if (item.kind === 'hobby') addHabitFrom({ title: item.title, pillar: item.pillar, perWeek: item.perWeek });
    if (item.kind === 'vice') addVice(item.title, item.pillar);
    if (item.kind === 'challenge') addChallenge({ title: item.title, note: item.note, pillar: item.pillar, length: item.length ?? 30 });
    if (item.kind === 'quest') addQuest({ title: item.title, note: item.note, pillar: item.pillar, xp: item.xp });
    haptic(20);
    toast({ title: 'Added', body: item.title, action: { label: 'Show', run: () => useUI.setState({ explore: null, tab: 'grow', growTab: TAB_FOR[item.kind] }) } });
  };

  return (
    <>
      <div className="grid gap-3">
        <Chips options={CATALOG_KINDS.map((k) => ({ value: k.id, label: k.label }))} isOn={(v) => v === kind} onToggle={setKind} />
        <Chips options={[{ value: 'all' as const, label: 'All areas' }, ...PILLARS.map((p) => ({ value: p.id, label: p.label }))]} isOn={(v) => v === pillar} onToggle={setPillar} />
        <p className="px-1 text-[13px] text-muted">{info.note}</p>
      </div>
      <div className="grid gap-2.5">
        {items.map((item) => {
          const added = have.has(item.title.toLowerCase());
          const meta = [PILLAR_LABEL[item.pillar], item.perWeek ? `${item.perWeek}× a week` : null, item.length ? `${item.length} days` : null, item.xp ? `+${item.xp} XP` : null].filter(Boolean).join(' · ');
          return (
            <div key={item.title} className="glass flex items-center gap-3 rounded-[22px] py-3 pr-2.5 pl-4">
              <div className="min-w-0 flex-1">
                <div className="font-medium leading-snug">{item.title}</div>
                <div className="mt-0.5 text-[12px] text-muted">
                  {meta}
                  {item.note ? ` · ${item.note}` : ''}
                </div>
              </div>
              <button
                type="button"
                aria-label={added ? `${item.title} added` : `Add ${item.title}`}
                disabled={added}
                onClick={() => add(item)}
                className={cn('press grid size-10 shrink-0 place-items-center rounded-full', added ? 'bg-raised text-muted' : 'bg-fg text-bg')}
              >
                {added ? <Check className="size-4" strokeWidth={3} /> : <Plus className="size-4" strokeWidth={2.5} />}
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}
