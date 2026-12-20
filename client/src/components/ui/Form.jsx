import { forwardRef } from 'react';

export function Field({ label, error, hint, required, className = '', children, htmlFor }) {
  return (
    <div className={className}>
      {label && (
        <label className="label" htmlFor={htmlFor}>
          {label}
          {required && <span className="ml-0.5 text-rose-500">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="mt-1 text-xs font-medium text-rose-600">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

export const Input = forwardRef(function Input({ label, error, hint, required, className = '', prefix, id, name, ...props }, ref) {
  const inputId = id || name;
  return (
    <Field label={label} error={error} hint={hint} required={required} className={className} htmlFor={inputId}>
      <div className="relative">
        {prefix && <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-500">{prefix}</span>}
        <input
          ref={ref}
          id={inputId}
          name={name}
          required={required}
          aria-invalid={Boolean(error)}
          className={`input ${prefix ? 'pl-9' : ''} ${error ? 'input-error' : ''}`}
          {...props}
        />
      </div>
    </Field>
  );
});

export function Select({ label, error, hint, required, className = '', options = [], placeholder, id, name, ...props }) {
  const inputId = id || name;
  return (
    <Field label={label} error={error} hint={hint} required={required} className={className} htmlFor={inputId}>
      <select id={inputId} name={name} required={required} className={`input pr-8 ${error ? 'input-error' : ''}`} {...props}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function Textarea({ label, error, hint, required, className = '', rows = 3, id, name, ...props }) {
  const inputId = id || name;
  return (
    <Field label={label} error={error} hint={hint} required={required} className={className} htmlFor={inputId}>
      <textarea id={inputId} name={name} rows={rows} required={required} className={`input ${error ? 'input-error' : ''}`} {...props} />
    </Field>
  );
}

export function FormSection({ title, description, children }) {
  return (
    <section className="grid gap-x-8 gap-y-4 border-b border-slate-100 pb-6 last:border-0 last:pb-0 md:grid-cols-3">
      <div>
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {description && <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 md:col-span-2">{children}</div>
    </section>
  );
}
