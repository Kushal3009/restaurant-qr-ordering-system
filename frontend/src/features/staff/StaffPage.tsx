import { useWorkspace } from '@/context/WorkspaceContext';
import { pretty } from '@/utils/format';
import { PageHeader, Empty, Toolbar } from '@/components/Page';
export function StaffPage() {
  const { can, people, user, match, busy, open } = useWorkspace();
  const staffList = people.filter((u) => match(u.name, u.email));
  return (
    <>
      <PageHeader
        title="Staff access"
        subtitle="Manage accounts and restaurant access."
        action={can('provision') ? 'Add staff' : undefined}
        onClick={() => open({ type: 'staff' })}
      />
      <Toolbar placeholder="Name or email" />
      {!staffList.length ? (
        <Empty />
      ) : (
        <div className="list">
          {staffList.map((u) => (
            <div key={u.id} className="row">
              <div className="grow">
                <strong>{u.name}</strong>
                <small>{u.email}</small>
              </div>
              <span>{u.roles.map(pretty).join(', ')}</span>
              {can('activate') && (
                <button
                  className="compact"
                  disabled={busy || user.id === u.id}
                  onClick={() => open({ type: 'active', user: u })}
                >
                  {u.active ? 'Disable' : 'Enable'}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
