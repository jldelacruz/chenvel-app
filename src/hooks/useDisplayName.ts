import { useAppSelector } from '@/store';

/** The signed-in user's agent name, or the username for accounts without one (e.g. admin). */
export function useDisplayName() {
  const user = useAppSelector((state) => state.auth.session?.user);
  return user?.agentName?.trim() || user?.userName || '';
}
