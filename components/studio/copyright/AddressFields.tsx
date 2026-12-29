"use client";

import type { Address } from "@/lib/copyrightTypes";
import type { regionsByName } from "@/lib/regions";
import { Box } from "../DetailsForm";
import Select from "../Select";

export function Line({ label, value, onChange, type = "text", max = 200, placeholder, className = "" }: { label: string; value: string; onChange: (value: string) => void; type?: string; max?: number; placeholder?: string; className?: string }) {
  return (
    <div className={className}>
      <Box label={label}>
        <input type={type} aria-label={label} value={value} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className="block h-6 w-full bg-transparent text-base outline-none" />
      </Box>
    </div>
  );
}

export default function AddressFields<T extends Address>({ value, countries, onChange }: { value: T; countries: ReturnType<typeof regionsByName>; onChange: (value: T) => void }) {
  const line = (key: keyof Address, label: string, className?: string, type?: string) => <Line label={label} type={type} className={className} value={value[key]} onChange={(text) => onChange({ ...value, [key]: text })} />;
  return (
    <div className="grid gap-4 sm:grid-cols-6">
      {line("name", "Full legal name (required)", "sm:col-span-3")}
      {line("email", "Email (required)", "sm:col-span-3", "email")}
      {line("phone", "Phone number (required)", "sm:col-span-3", "tel")}
      <Select className="sm:col-span-3" label="Country/Region (required)" value={value.country} options={countries.map(({ code, name }) => [code, name])} onChange={(country) => onChange({ ...value, country })} />
      {line("street", "Street address (required)", "sm:col-span-6")}
      {line("city", "City (required)", "sm:col-span-2")}
      {line("state", "State or province", "sm:col-span-2")}
      {line("zip", "ZIP or postal code", "sm:col-span-2")}
    </div>
  );
}
