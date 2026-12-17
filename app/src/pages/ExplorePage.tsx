import { PageHeader } from '@/components/PageHeader';
import { CountryCharts } from '@/components/music/CountryCharts';
import { useFeedCountries } from '@/state/feedCountries';
import { ExploreMoods } from '@/components/music/ExploreMoods';
import { ExploreReleases } from '@/components/music/ExploreReleases';
import { EmptyState, LoadError, NeedsExtension } from '@/components/music/States';
import { useCategories, useExploreReleases, useYouTubeReady } from '@/data/music/queries';
import { ExploreSkeleton } from '@/skeletons/PageSkeletons';

/** Ciel's Explore combines new releases with mood and genre cards. */
export default function ExplorePage() {
  const countries = useFeedCountries((s) => s.countries);
  const { missing } = useYouTubeReady();
  const categories = useCategories();
  const releases = useExploreReleases();
  const shelves = (releases.data ?? []).filter((shelf) => shelf.items.length);
  if (countries.length) return <><PageHeader title="Explore" /><CountryCharts countries={countries} page="explore" /></>;
  if (missing) return <><PageHeader title="Explore" /><NeedsExtension /></>;
  return (
    <>
      <PageHeader title="Explore" />
      <ExploreReleases shelves={shelves} />
      {categories.isError ? <LoadError error={categories.error} onRetry={() => void categories.refetch()} />
        : categories.data ? (categories.data.some((group) => group.categories.length)
          ? <ExploreMoods groups={categories.data} withReleases={shelves.length > 0} />
          : <EmptyState title="Nothing to explore yet" />)
        : <ExploreSkeleton title={false} />}
    </>
  );
}
