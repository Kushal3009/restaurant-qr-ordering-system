'use client';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useWorkspaceData } from '@/hooks/useWorkspaceData';
import { mutate } from '@/services/workspace';
import { errorText } from '@/utils/format';
import type { Action, Feature, Panel, Role, Section, User } from '@/types/staff';

export type WorkspaceProps = { user: User; role: Role; initial?: Section };
function useWorkspaceState({ user, role, initial }: WorkspaceProps) {
  const router = useRouter();
  const [search, find] = useState('');
  const [panel, setPanel] = useState<Panel>();
  const [temporary, setTemporary] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [orderVersion, bump] = useState(0);
  const clearSensitive = useCallback(() => {
    setPanel(undefined);
    setTemporary('');
    find('');
    setError('');
  }, []);
  const state = useWorkspaceData(user, role, initial, clearSensitive);
  const can = (key: Feature) => state.features.includes(key);
  const navigate = (page: Section) => {
    if (state.nav.includes(page)) router.push('/staff/' + role.toLowerCase() + '/' + page.toLowerCase());
  };
  const open = (next?: Panel) => {
    setError('');
    setPanel(next);
  };
  const act: Action = async (path, body, method) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await mutate(role, path, body, method);
      if (result.temporaryPassword) setTemporary(result.temporaryPassword);
      if (panel?.type === 'order') {
        find('');
        bump((v) => v + 1);
      }
      setPanel(undefined);
    } catch (e) {
      setError(errorText(e));
    } finally {
      await state.refresh();
      setBusy(false);
    }
  };
  const query = search.trim().toLowerCase();
  const match = (...values: (string | number)[]) =>
    values.some((value) => String(value).toLowerCase().includes(query));
  return {
    ...state,
    user,
    role,
    can,
    navigate,
    match,
    search,
    find,
    panel,
    open,
    temporary,
    setTemporary,
    busy,
    error,
    act,
    orderVersion,
    orders: state.board?.orders ?? [],
    dishes: state.board?.dishes ?? [],
    people: state.people ?? [],
  };
}
const WorkspaceContext = createContext<ReturnType<typeof useWorkspaceState> | null>(null);
export function WorkspaceProvider({ children, ...props }: WorkspaceProps & { children: ReactNode }) {
  const value = useWorkspaceState(props);
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}
export function useWorkspace() {
  const state = useContext(WorkspaceContext);
  if (!state) throw new Error('WorkspaceProvider is required.');
  return state;
}
