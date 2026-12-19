import type { ReactNode } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface FieldProps {
  label: string;
  htmlFor?: string;
  unit?: string;
  hint?: string;
  children: ReactNode;
}

export function Field({ label, htmlFor, unit, hint, children }: FieldProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={htmlFor} className="text-xs text-foreground">
          {label}
        </Label>
        {unit ? <span className="font-mono text-[11px] text-muted-foreground">{unit}</span> : null}
      </div>
      {children}
      {hint ? <p className="text-[11px] text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

interface NumberFieldProps {
  id: string;
  label: string;
  unit?: string;
  hint?: string;
  /** Text value so the field can be empty instead of forcing a made-up number. */
  value: string;
  onChange: (value: string) => void;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
}

export function NumberField({ id, label, unit, hint, value, onChange, ...rest }: NumberFieldProps) {
  const fieldProps = { label, htmlFor: id, ...(unit ? { unit } : {}), ...(hint ? { hint } : {}) };
  return (
    <Field {...fieldProps}>
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        className="font-mono"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...rest}
      />
    </Field>
  );
}

/** Parses a number field; null when empty or invalid. */
export function parseNumber(value: string): number | null {
  if (value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

interface SelectFieldProps {
  id: string;
  label: string;
  hint?: string;
  value: string | null;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  placeholder: string;
}

export function SelectField({ id, label, hint, value, onChange, options, placeholder }: SelectFieldProps) {
  const fieldProps = { label, htmlFor: id, ...(hint ? { hint } : {}) };
  return (
    <Field {...fieldProps}>
      <Select value={value ?? ""} onValueChange={onChange} disabled={options.length === 0}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
