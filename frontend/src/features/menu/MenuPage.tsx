import { Pencil } from 'lucide-react';
import { useWorkspace } from '@/context/WorkspaceContext';
import { PageHeader, Toolbar, Empty } from '@/components/Page';
import { cash } from '@/utils/format';
import { ops } from '@/services/workspace';

export function MenuPage() {
  const { dishes, match, can, busy, open, act } = useWorkspace();
  const visible = dishes.filter((d) => match(d.name, d.category));
  const count = dishes.filter((d) => d.available).length;
  return (
    <>
      <PageHeader
        title="Menu items"
        subtitle={count + ' available · ' + (dishes.length - count) + ' unavailable'}
        action={can('addDish') ? 'Add dish' : undefined}
        onClick={() => open({ type: 'edit' })}
      />
      <Toolbar placeholder="Dish or category" />
      {visible.length ? (
        <div className="list">
          {visible.map((d) => (
            <div className="row" key={d.id}>
              <div className="grow">
                <strong>{d.name}</strong>
                <small>{d.category}</small>
              </div>
              {can('prices') && <b>{cash(d.price!)}</b>}
              {can('availability') ? (
                <button
                  role="switch"
                  aria-checked={d.available}
                  aria-label={d.name + ' available'}
                  className="toggle"
                  disabled={busy}
                  onClick={() =>
                    act(
                      ops + '/dishes/' + d.id,
                      { revision: d.revision, available: !d.available },
                      'PATCH',
                    )
                  }
                >
                  <span>{d.available ? 'Available' : 'Unavailable'}</span>
                  <i />
                </button>
              ) : (
                <small>{d.available ? 'Available' : 'Unavailable'}</small>
              )}
              {(can('editDish') || can('changePrice')) && (
                <button
                  className="icon"
                  aria-label={'Edit ' + d.name}
                  onClick={() => open({ type: 'edit', dish: d })}
                >
                  <Pencil />
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <Empty />
      )}
    </>
  );
}
