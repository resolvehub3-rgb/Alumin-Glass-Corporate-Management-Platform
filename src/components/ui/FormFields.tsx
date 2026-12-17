import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';

interface BaseFieldProps {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  id?: string;
}

export function Input({
  label,
  error,
  hint,
  required,
  id,
  className = '',
  ...rest
}: BaseFieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const inputId = id || `input-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-xs font-bold tracking-wide text-[#1E293B]">
        {label}
        {required && <span className="text-[#DC2626] ml-0.5">*</span>}
      </label>
      <input
        id={inputId}
        required={required}
        className={`w-full rounded-xl border bg-white/95 px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-400 shadow-2xs transition-all duration-200 hover:border-slate-400 focus:border-[#315B7D] focus:ring-4 focus:ring-[#315B7D]/10 focus:outline-none disabled:bg-[#F1F5F9] ${
          error ? 'border-[#DC2626]' : 'border-slate-300'
        } ${className}`}
        {...rest}
      />
      {hint && !error && <p className="text-xs text-[#64748B]">{hint}</p>}
      {error && <p className="text-xs font-medium text-[#DC2626]">{error}</p>}
    </div>
  );
}

export function Select({
  label,
  error,
  hint,
  required,
  id,
  className = '',
  children,
  ...rest
}: BaseFieldProps & SelectHTMLAttributes<HTMLSelectElement>) {
  const selectId = id || `select-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={selectId} className="text-xs font-bold tracking-wide text-[#1E293B]">
        {label}
        {required && <span className="text-[#DC2626] ml-0.5">*</span>}
      </label>
      <select
        id={selectId}
        required={required}
        className={`w-full rounded-xl border bg-white/95 px-3.5 py-2.5 text-sm text-[#0F172A] shadow-2xs transition-all duration-200 hover:border-slate-400 focus:border-[#315B7D] focus:ring-4 focus:ring-[#315B7D]/10 focus:outline-none disabled:bg-[#F1F5F9] ${
          error ? 'border-[#DC2626]' : 'border-slate-300'
        } ${className}`}
        {...rest}
      >
        {children}
      </select>
      {hint && !error && <p className="text-xs text-[#64748B]">{hint}</p>}
      {error && <p className="text-xs font-medium text-[#DC2626]">{error}</p>}
    </div>
  );
}

export function Textarea({
  label,
  error,
  hint,
  required,
  id,
  className = '',
  rows = 4,
  ...rest
}: BaseFieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const areaId = id || `textarea-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={areaId} className="text-xs font-bold tracking-wide text-[#1E293B]">
        {label}
        {required && <span className="text-[#DC2626] ml-0.5">*</span>}
      </label>
      <textarea
        id={areaId}
        required={required}
        rows={rows}
        className={`w-full rounded-xl border bg-white/95 px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-400 shadow-2xs transition-all duration-200 hover:border-slate-400 focus:border-[#315B7D] focus:ring-4 focus:ring-[#315B7D]/10 focus:outline-none disabled:bg-[#F1F5F9] ${
          error ? 'border-[#DC2626]' : 'border-slate-300'
        } ${className}`}
        {...rest}
      />
      {hint && !error && <p className="text-xs text-[#64748B]">{hint}</p>}
      {error && <p className="text-xs font-medium text-[#DC2626]">{error}</p>}
    </div>
  );
}
