import type { ReactNode } from 'react';
import { Plus, Search, UtensilsCrossed } from 'lucide-react';
import { useWorkspace } from '@/context/WorkspaceContext';

export function PageHeader({
  title,
  subtitle,
  action,
  onClick,
}: {
  title: string;
  subtitle: string;
  action?: string;
  onClick?: () => void;
}) {
  const { busy } = useWorkspace();
  return (
    <div className="heading title">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {action && (
        <button className="primary" disabled={busy} onClick={onClick}>
          <Plus />
          {action}
        </button>
      )}
    </div>
  );
}
export function Empty() {
  const { search, page, can } = useWorkspace();
  return (
    <div className="empty">
      <UtensilsCrossed />
      <h3>{search ? 'No matches' : 'Nothing here yet'}</h3>
      <p>
        {search
          ? 'Try a different search.'
          : page === 'Menu' && can('addDish')
            ? 'Add your first dish to take orders.'
            : 'Updates appear here automatically.'}
      </p>
    </div>
  );
}
export function Toolbar({ children, placeholder }: { children?: ReactNode; placeholder: string }) {
  const { search, find } = useWorkspace();
  return (
    <div className="tools">
      <div className="filters">{children}</div>
      <label className="search">
        <Search />
        <input
          aria-label="Search"
          type="search"
          placeholder={placeholder}
          value={search}
          onChange={(e) => find(e.target.value)}
        />
      </label>
    </div>
  );
}
