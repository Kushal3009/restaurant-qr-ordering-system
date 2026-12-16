import { ArrowRight, ChevronRight, LockKeyhole, LogOut, Store, RefreshCw } from 'lucide-react';
import { Brand } from './Brand';
import { signOut } from '@/services/auth';
import { useWorkspace } from '@/context/WorkspaceContext';
import { pretty } from '@/utils/format';
import { sectionIcons } from '@/components/sectionIcons';
export function Sidebar() {
  const { user, role, nav, page, navigate, orders } = useWorkspace();
  return (
    <aside>
      <Brand />
      <div className="location">
        <Store />
        <div>
          <b>Saffron Kitchen</b>
          <small>Restaurant</small>
        </div>
      </div>
      <div className="eyebrow">Workspace</div>
      <nav>
        {nav.map((title) => {
          const Icon = sectionIcons[title];
          return (
            <button
              key={title}
              className={page === title ? 'selected' : ''}
              onClick={() => navigate(title)}
            >
              <Icon />
              {title}
              {title === 'Orders' && orders.some((o) => o.decision === 'PENDING') && (
                <b>{orders.filter((o) => o.decision === 'PENDING').length}</b>
              )}
            </button>
          );
        })}
      </nav>
      <div className="bottom">
        {user.roles
          .filter((r) => r !== role)
          .map((r) => (
            <a href={'/staff/' + r.toLowerCase()} key={r}>
              <ArrowRight />
              Switch to {pretty(r)}
            </a>
          ))}
        <a href="/staff/account">
          <LockKeyhole />
          Change password
        </a>
        <button onClick={signOut}>
          <LogOut />
          Sign out
        </button>
      </div>
    </aside>
  );
}
export function Topbar() {
  const { role, user, page, refresh, updated, fault } = useWorkspace();
  return (
    <div className="topbar">
      <div className="crumb">
        <Store />
        Saffron Kitchen <ChevronRight />
        {page}
      </div>
      <div className="inline">
        {user.roles.length > 1 && (
          <select
            className="mobile-role"
            aria-label="Workspace"
            value={role}
            onChange={(e) => location.assign('/staff/' + e.target.value.toLowerCase())}
          >
            {user.roles.map((r) => (
              <option key={r} value={r}>
                {pretty(r)}
              </option>
            ))}
          </select>
        )}
        <button className="sync" onClick={refresh} aria-label="Refresh orders">
          <i className={fault ? 'offline' : ''} />
          {fault ? 'Offline' : updated ? 'Live' : 'Connecting'}
          <RefreshCw />
        </button>
        <a href="/staff/account" className="profile">
          <b>{user.name[0].toUpperCase()}</b>
          <div>
            <strong>{user.name}</strong>
            <small>{pretty(role)}</small>
          </div>
        </a>
        <button className="icon mobile-exit" onClick={signOut} aria-label="Sign out">
          <LogOut />
        </button>
      </div>
    </div>
  );
}
