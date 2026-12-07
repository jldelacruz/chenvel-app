import { useCallback, useState } from 'react';

/**
 * Pull-to-refresh for a screen: pass the query's `refetch`, spread the result onto Screen.
 *
 *   const pull = usePullToRefresh(refetch);
 *   <Screen ... {...pull}>
 *
 * The spinner shows only for a pull (not for other background loads) and stops when the reload
 * finishes, whether or not it succeeded (errors show in the screen as usual).
 */
export function usePullToRefresh(refetch: () => unknown) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } catch {
      // E.g. a query that hasn't started yet; nothing to reload.
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);
  return { refreshing, onRefresh };
}
