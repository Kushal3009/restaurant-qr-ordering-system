import { useWorkspace } from '@/context/WorkspaceContext';
import type { Dish } from '@/types/staff';
import { ops } from '@/services/workspace';

export function DishForm({ dish }: { dish?: Dish }) {
  const { act, busy, can } = useWorkspace();
  const details = !dish || can('editDish');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const changes = {
          ...(details ? { name: f.get('name'), category: f.get('category') } : {}),
          ...(can('changePrice') ? { price: Math.round(Number(f.get('price')) * 100) } : {}),
          ...(can('availability')
            ? { available: f.has('available') }
            : !dish
              ? { available: true }
              : {}),
          revision: dish?.revision,
        };
        void act(ops + '/dishes' + (dish ? '/' + dish.id : ''), changes, dish ? 'PATCH' : 'POST');
      }}
    >
      {details ? (
        <>
          <label>
            Dish name
            <input name="name" required maxLength={90} defaultValue={dish?.name} />
          </label>
          <label>
            Category
            <input name="category" required maxLength={40} defaultValue={dish?.category} />
          </label>
        </>
      ) : (
        <strong>{dish?.name}</strong>
      )}
      {can('changePrice') && (
        <label>
          Price (₹)
          <input
            required
            name="price"
            type="number"
            min="0.01"
            max="100000"
            step="0.01"
            defaultValue={dish ? dish.price! / 100 : undefined}
          />
        </label>
      )}
      {can('availability') && (
        <label className="inline">
          <input type="checkbox" name="available" defaultChecked={dish?.available ?? true} />
          Available to order
        </label>
      )}
      <button disabled={busy} className="primary">
        Save dish
      </button>
    </form>
  );
}
