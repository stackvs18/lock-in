import { ConfirmButton, DayPicker, Field, Segmented, Sheet, Stepper, fieldClass } from '@/components/ui/kit';
import { PILLARS } from '@/lib/catalog';
import { deleteHabit, updateHabit, useData } from '@/store/data';
import { useUI } from '@/store/ui';

export function HabitSheet() {
  const id = useUI((s) => s.habit);
  const habit = useData((d) => d.habits.find((h) => h.id === id));
  const close = () => useUI.setState({ habit: null });
  return (
    <Sheet open={!!habit} onClose={close} title={habit?.perWeek ? 'Hobby' : 'Habit'}>
      {habit && (
        <>
          <Field label="Name">
            <input value={habit.title} onChange={(e) => updateHabit(habit.id, { title: e.target.value })} onBlur={() => !habit.title.trim() && updateHabit(habit.id, { title: 'Habit' })} className={fieldClass} />
          </Field>
          <Field label="Kind">
            <Segmented
              label="Kind"
              value={habit.perWeek ? 'hobby' : 'habit'}
              options={[
                { value: 'habit', label: 'Daily habit' },
                { value: 'hobby', label: 'Hobby' },
              ]}
              onChange={(v) => updateHabit(habit.id, { perWeek: v === 'hobby' ? 3 : undefined })}
            />
          </Field>
          {habit.perWeek ? (
            <Field label="Times a week" hint="Any days you like. Counts Monday to Sunday.">
              <Stepper label="times a week" value={habit.perWeek} min={1} max={7} onChange={(perWeek) => updateHabit(habit.id, { perWeek })} format={(v) => `${v}× a week`} />
            </Field>
          ) : (
            <Field label="Days" hint="On other days it doesn’t show on Today and doesn’t break your streak.">
              <DayPicker days={habit.days} onChange={(days) => updateHabit(habit.id, { days })} />
            </Field>
          )}
          <Field label="Grows">
            <Segmented label="Area" value={habit.pillar ?? 'mind'} options={PILLARS.map((p) => ({ value: p.id, label: p.label }))} onChange={(pillar) => updateHabit(habit.id, { pillar })} />
          </Field>
          <div className="border-t border-line pt-4">
            <ConfirmButton
              className="-ml-3"
              onConfirm={() => {
                close();
                deleteHabit(habit.id);
              }}
            >
              Delete
            </ConfirmButton>
          </div>
        </>
      )}
    </Sheet>
  );
}
