import { PageHeader } from '@/components/PageHeader';
import { AllMoodsGrid } from '@/components/music/LivePicks';
import { Select } from '@/components/Select';
import { MOOD_ACTIVITIES, useMoodActivity } from '@/state/moodActivity';

export default function MoodsPage() {
  const activity = useMoodActivity((s) => s.activity);
  const setActivity = useMoodActivity((s) => s.setActivity);
  return <><PageHeader title="Moods" />
    <div className="mx-(--body-gutter) mb-4 flex items-center gap-3">
      <span className="type-body text-secondary">Current activity</span>
      <Select label="Current activity" value={activity} onChange={setActivity}
        options={MOOD_ACTIVITIES.map((value) => ({ value, label: value }))} />
    </div>
    <AllMoodsGrid /></>;
}
