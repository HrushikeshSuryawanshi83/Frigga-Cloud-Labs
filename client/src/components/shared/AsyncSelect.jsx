import { useEffect, useRef, useState } from 'react';
import { ChevronsUpDown, Loader2, X } from 'lucide-react';
import { useDebounce } from '../../hooks/useApi';
import { Field } from '../ui/Form';

/**
 * Searchable select backed by an API.
 *   load(search) -> Promise<items>
 *   getLabel(item), getSub(item)
 *   value: selected item object (or null)
 */
export default function AsyncSelect({ label, value, onChange, load, getLabel, getSub, placeholder = 'Search…', error, required, disabled }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const debounced = useDebounce(query, 250);
  const boxRef = useRef(null);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    setLoading(true);
    loadRef
      .current(debounced)
      .then((res) => alive && setItems(res || []))
      .catch(() => alive && setItems([]))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [debounced, open]);

  useEffect(() => {
    const onDoc = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  return (
    <Field label={label} error={error} required={required}>
      <div className="relative" ref={boxRef}>
        {value && !open ? (
          <button
            type="button"
            disabled={disabled}
            onClick={() => setOpen(true)}
            className={`input flex items-center justify-between text-left ${error ? 'input-error' : ''}`}
          >
            <span className="min-w-0">
              <span className="block truncate font-medium">{getLabel(value)}</span>
              {getSub && <span className="block truncate text-xs text-slate-500">{getSub(value)}</span>}
            </span>
            {!disabled && (
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  onChange(null);
                }}
                className="ml-2 rounded p-1 text-slate-400 hover:text-slate-600"
                aria-label="Clear selection"
              >
                <X className="h-4 w-4" />
              </span>
            )}
          </button>
        ) : (
          <div className="relative">
            <input
              className={`input pr-9 ${error ? 'input-error' : ''}`}
              placeholder={placeholder}
              value={query}
              disabled={disabled}
              onFocus={() => setOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
              }}
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ChevronsUpDown className="h-4 w-4" />}
            </span>
          </div>
        )}

        {open && (
          <div className="scroll-thin absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-pop">
            {!loading && items.length === 0 && <p className="px-3 py-3 text-sm text-slate-500">No results</p>}
            {items.map((item) => (
              <button
                type="button"
                key={item._id}
                onClick={() => {
                  onChange(item);
                  setQuery('');
                  setOpen(false);
                }}
                className="block w-full px-3 py-2 text-left hover:bg-slate-50"
              >
                <span className="block truncate text-sm font-medium text-slate-900">{getLabel(item)}</span>
                {getSub && <span className="block truncate text-xs text-slate-500">{getSub(item)}</span>}
              </button>
            ))}
          </div>
        )}
      </div>
    </Field>
  );
}
