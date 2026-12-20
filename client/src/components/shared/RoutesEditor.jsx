import { Plus, Trash2, ArrowRight } from 'lucide-react';
import Button from '../ui/Button';

/** Edit a list of preferred routes: [{ from, to }] */
export default function RoutesEditor({ value = [], onChange, label = 'Preferred routes' }) {
  const update = (i, key, v) => onChange(value.map((r, idx) => (idx === i ? { ...r, [key]: v } : r)));
  const remove = (i) => onChange(value.filter((_, idx) => idx !== i));
  const add = () => onChange([...value, { from: '', to: '' }]);

  return (
    <div className="sm:col-span-2">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="label mb-0">{label}</span>
        <Button variant="ghost" size="sm" icon={Plus} onClick={add}>
          Add route
        </Button>
      </div>
      {value.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 px-3 py-3 text-center text-xs text-slate-500">
          No routes yet. Routes help the matching engine recommend this vehicle.
        </p>
      ) : (
        <div className="space-y-2">
          {value.map((r, i) => (
            <div key={i} className="flex items-center gap-2">
              <input className="input" placeholder="From city" value={r.from} onChange={(e) => update(i, 'from', e.target.value)} aria-label="Route from" />
              <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
              <input className="input" placeholder="To city" value={r.to} onChange={(e) => update(i, 'to', e.target.value)} aria-label="Route to" />
              <Button variant="danger-ghost" size="icon-sm" onClick={() => remove(i)} aria-label="Remove route">
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
