import { ConfirmButton, DayPicker, Field, Sheet, fieldClass } from '@/components/ui/kit';
import { deleteHabit, updateHabit, useData } from '@/store/data';
import { useUI } from '@/store/ui';

export function HabitSheet() {
  const id = useUI((s) => s.habit);
  const habit = useData((d) => d.habits.find((h) => h.id === id));
  const close = () => useUI.setState({ habit: null });
  return (
    <Sheet open={!!habit} onClose={close} title="Habit">
      {habit && (
        <>
          <Field label="Name">
            <input value={habit.title} onChange={(e) => updateHabit(habit.id, { title: e.target.value })} onBlur={() => !habit.title.trim() && updateHabit(habit.id, { title: 'Habit' })} className={fieldClass} />
          </Field>
          <Field label="Days" hint="On other days it doesn’t show on Today and doesn’t break your streak.">
            <DayPicker days={habit.days} onChange={(days) => updateHabit(habit.id, { days })} />
          </Field>
          <div className="border-t border-line pt-4">
            <ConfirmButton
              className="-ml-3"
              onConfirm={() => {
                close();
                deleteHabit(habit.id);
              }}
            >
              Delete habit
            </ConfirmButton>
          </div>
        </>
      )}
    </Sheet>
  );
}
