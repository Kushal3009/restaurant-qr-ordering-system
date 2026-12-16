import { useWorkspace } from '@/context/WorkspaceContext';
import { ops } from '@/services/workspace';
import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { Dish } from '@/types/staff';
import { cash } from '@/utils/format';
export function NewOrder() {
  const { act, busy, can, dishes } = useWorkspace();
  const [items, setItems] = useState<{ dish: Dish; quantity: number; note: string }[]>([]);
  const [operationId] = useState(() => crypto.randomUUID());
  const [search, setSearch] = useState('');
  const replace = (index: number, quantity: number, note: string) =>
    setItems(
      items.map((i, j) => (j === index ? { ...i, quantity, note } : i)).filter((i) => i.quantity),
    );
  const stale = items.some(
    (i) => !dishes.some((d) => d.id === i.dish.id && d.available && d.revision === i.dish.revision),
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void act(ops + '/orders', {
          operationId,
          table: Number(f.get('table')),
          request: f.get('request') ?? '',
          items: items.map((i) => ({
            dishId: i.dish.id,
            revision: i.dish.revision,
            quantity: i.quantity,
            note: i.note,
          })),
        });
      }}
    >
      <label>
        Table number
        <input type="number" name="table" min="1" max="999" placeholder="1–999" required />
      </label>
      <label>
        Find a dish
        <input
          type="search"
          placeholder="Search the menu"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      <div className="picker">
        {dishes
          .filter((d) => d.available && d.name.toLowerCase().includes(search.toLowerCase()))
          .map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => {
                setItems([...items, { dish: d, quantity: 1, note: '' }]);
                setSearch('');
              }}
            >
              <Plus />
              {d.name}
              {can('prices') && <small>{cash(d.price!)}</small>}
            </button>
          ))}
        {!dishes.some((d) => d.available) && 'Add an available dish to the menu first.'}
      </div>
      {items.map(({ dish, quantity, note }, index) => (
        <div key={index}>
          <div className="between">
            <strong>{dish.name}</strong>
            <div className="inline">
              <button
                type="button"
                className="icon"
                aria-label="Remove one"
                onClick={() => replace(index, quantity - 1, note)}
              >
                <Minus />
              </button>
              {quantity}
              <button
                type="button"
                className="icon"
                disabled={quantity >= 50}
                aria-label="Add one"
                onClick={() => replace(index, quantity + 1, note)}
              >
                <Plus />
              </button>
            </div>
          </div>
          {can('requests') && (
            <input
              maxLength={180}
              aria-label={dish.name + ' note'}
              value={note}
              placeholder="Preparation note (optional)"
              onChange={(e) => replace(index, quantity, e.target.value)}
            />
          )}
        </div>
      ))}
      {can('requests') && (
        <label>
          Guest request
          <textarea name="request" placeholder="Anything else for the kitchen?" maxLength={400} />
        </label>
      )}
      {stale && <p role="alert">Menu changed. Remove affected dishes and add them again.</p>}
      <button className="primary" disabled={busy || !items.length || stale}>
        Send for approval
        {can('prices') ? ' · ' + cash(items.reduce((v, i) => v + i.dish.price! * i.quantity, 0)) : ''}
      </button>
    </form>
  );
}
