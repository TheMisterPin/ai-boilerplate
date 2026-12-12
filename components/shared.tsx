import type { ReactNode } from "react";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";
export function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  return (
    <Dialog
      open={!!title}
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <DialogContent
        className="max-h-[85dvh] overflow-auto"
        aria-describedby={undefined}
      >
        <DialogTitle className="break-all pr-9">{title}</DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  );
}
export function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (s: string) => void;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {options.map((v) => (
        <option key={v}>{v}</option>
      ))}
    </select>
  );
}
export function Toggle({
  label,
  value,
  change,
}: {
  label: string;
  value: boolean;
  change: (v: boolean) => void;
}) {
  return (
    <label className="between min-h-11 cursor-pointer">
      {label}
      <input
        type="checkbox"
        role="switch"
        checked={value}
        className="toggle"
        onChange={(e) => change(e.target.checked)}
      />
    </label>
  );
}
export function Table({
  columns,
  children,
}: {
  columns: string[];
  children: ReactNode;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
export function Status({ escalated }: { escalated: boolean }) {
  return (
    <span className={escalated ? "pill text-destructive" : "pill text-success"}>
      {escalated ? "Escalated" : "AI resolved"}
    </span>
  );
}
export function Filters({
  query,
  search,
  options,
  status,
  filter,
}: {
  query: string;
  search: (v: string) => void;
  options: string[];
  status: string;
  filter: (v: string) => void;
}) {
  return (
    <div className="row flex-wrap">
      <input
        className="flex-1 basis-36"
        type="search"
        aria-label="Search"
        placeholder="Search…"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <div>
        <Select
          label="Filter by status"
          value={status}
          options={options}
          onChange={filter}
        />
      </div>
    </div>
  );
}
