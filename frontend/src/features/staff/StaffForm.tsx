import { useWorkspace } from '@/context/WorkspaceContext';
import { pretty } from '@/utils/format';
import type { Panel } from '@/types/staff';
export function StaffForm({ panel: p }: { panel: Extract<Panel, { type: 'staff' | 'active' }> }) {
  const { act, busy } = useWorkspace();
  if (p.type === 'staff')
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void act('/admin/staff', {
            name: f.get('name'),
            email: f.get('email'),
            roles: f.getAll('role'),
          });
        }}
      >
        <label>
          Full name
          <input name="name" required maxLength={80} />
        </label>
        <label>
          Work email
          <input name="email" type="email" required />
        </label>
        <fieldset>
          <legend>Access</legend>
          {['ADMIN', 'MANAGER', 'KITCHEN'].map((r) => (
            <label className="inline" key={r}>
              <input name="role" value={r} type="checkbox" />
              {pretty(r)}
            </label>
          ))}
        </fieldset>
        <button disabled={busy} className="primary">
          Create account
        </button>
      </form>
    );
  if (p.type === 'active')
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void act('/admin/staff/' + p.user.id, { active: !p.user.active }, 'PATCH');
        }}
      >
        <p>
          {p.user.active ? 'Disable access and sign out' : 'Enable access for'} {p.user.name}?
        </p>
        <button disabled={busy} className="primary">
          Confirm
        </button>
      </form>
    );
  return null;
}
