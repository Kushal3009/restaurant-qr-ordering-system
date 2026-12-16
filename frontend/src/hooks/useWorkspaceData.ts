import { useState, useCallback, useEffect, useRef } from 'react';
import { loadSection, workspaceAccess } from '@/services/workspace';
import { markActive } from '@/services/auth';
import { visibleSections } from '@/utils/navigation';
import { errorText } from '@/utils/format';
import type { User, Role, Feature, Section, Snapshot } from '@/types/staff';

type State = Snapshot & {
  features: Feature[];
  nav: Section[];
  page?: Section;
  updated: boolean;
  fault: string;
};
const blank: State = { features: [], nav: [], updated: false, fault: '' };
export function useWorkspaceData(
  user: User,
  role: Role,
  initial: Section | undefined,
  clearSensitive: () => void,
) {
  const [state, setState] = useState<State>(blank);
  const revision = useRef(0);
  const previous = useRef('');
  const refresh = useCallback(async () => {
    const id = ++revision.current;
    try {
      const access = await workspaceAccess(role);
      if (id !== revision.current) return;
      if (access.user.id !== user.id) {
        location.replace('/staff');
        return;
      }
      const features = access.features;
      const nav = visibleSections(role, features);
      const page = initial && nav.includes(initial) ? initial : nav[0];
      const signature = page === 'Access' ? 'Access' : JSON.stringify([page, features]);
      if (previous.current && previous.current !== signature) {
        clearSensitive();
        setState(blank);
      }
      previous.current = signature;
      const data = await loadSection(role, page);
      if (id !== revision.current) return;
      setState({ ...data, features, nav, page, updated: true, fault: '' });
    } catch (error) {
      if (id !== revision.current) return;
      clearSensitive();
      setState({ ...blank, fault: errorText(error) });
    }
  }, [initial, role, user.id, clearSensitive]);
  useEffect(() => {
    void refresh();
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 5000);
    let last = Date.now();
    const active = () => {
      if (Date.now() - last >= 60000) {
        last = Date.now();
        void markActive().catch(() => void refresh());
      }
    };
    window.addEventListener('focus', refresh);
    window.addEventListener('pointerdown', active);
    window.addEventListener('keydown', active);
    return () => {
      revision.current++;
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('pointerdown', active);
      window.removeEventListener('keydown', active);
    };
  }, [refresh]);
  return { ...state, refresh };
}
