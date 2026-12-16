import { useState } from 'react';
import { ChefHat, ShieldCheck, UserRound, LockKeyhole, Info } from 'lucide-react';
import { useWorkspace } from '@/context/WorkspaceContext';
import { PageHeader } from '@/components/Page';
import { pretty } from '@/utils/format';
import type { Role, FeatureSetting } from '@/types/staff';

const roles = { ADMIN: ShieldCheck, MANAGER: UserRound, KITCHEN: ChefHat };
export function AccessPage() {
  const { settings = [], busy, act } = useWorkspace();
  const [selected, select] = useState<Role>('MANAGER');
  const current = settings.find((row) => row.role === selected);
  if (!current) return <p role="alert">Feature settings are unavailable.</p>;
  const groups = new Map<string, FeatureSetting[]>();
  current.features.forEach((f) => groups.set(f.group, [...(groups.get(f.group) ?? []), f]));
  const count = current.features.filter((f) => f.active).length;
  return (
    <section className="access-page">
      <PageHeader
        title="Feature access"
        subtitle="Choose what each staff role can see and do. Changes save immediately."
      />
      <div className="role-picker" role="group" aria-label="Staff role">
        {settings.map(({ role }) => {
          const Icon = roles[role];
          return (
            <button key={role} aria-pressed={selected === role} onClick={() => select(role)}>
              <Icon />
              {pretty(role)}
            </button>
          );
        })}
      </div>
      <div className="access-summary">
        <div>
          <h2>{pretty(selected)} permissions</h2>
          <p>Applies to every {pretty(selected).toLowerCase()} workspace, including open sessions.</p>
        </div>
        <span className="badge READY" role="status">
          {busy ? 'Saving…' : count + ' of ' + current.features.length + ' on'}
        </span>
      </div>
      <div className="access-groups">
        {[...groups].map(([group, features]) => (
          <section key={group} className="list access-group">
            <h3>{group}</h3>
            {features.map((f) => {
              const blocked = f.blockedBy.length > 0;
              return (
                <div className="row" key={f.key}>
                  <div className="grow">
                    <strong>{f.label}</strong>
                    {blocked ? (
                      <small>
                        <LockKeyhole />
                        Requires {f.blockedBy.join(' and ')}
                      </small>
                    ) : f.key === 'requests' ? (
                      <small>
                        Turning this off hides guest instructions on every ticket for this role.
                      </small>
                    ) : null}
                  </div>
                  <button
                    role="switch"
                    aria-label={f.label}
                    aria-checked={f.active}
                    className="toggle"
                    disabled={busy || blocked}
                    onClick={() =>
                      act(
                        '/admin/features',
                        {
                          role: selected,
                          feature: f.key,
                          enabled: !f.enabled,
                          version: current.version,
                        },
                        'PATCH',
                      )
                    }
                  >
                    <span>{f.active ? 'On' : 'Off'}</span>
                    <i />
                  </button>
                </div>
              );
            })}
          </section>
        ))}
      </div>
      <div className="access-help">
        <Info />
        <span>
          Turning off a section also hides its actions. Their previous settings return when you enable it
          again. Admins always retain access to this screen.
        </span>
      </div>
    </section>
  );
}
