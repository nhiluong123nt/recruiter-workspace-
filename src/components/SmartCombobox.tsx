"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Plus } from "lucide-react";

interface SmartComboboxProps {
  value: string;
  onChange: (value: string) => void;
  options: string[];
  onAddOption?: (newValue: string) => void;
  placeholder?: string;
  addLabel?: string;
  className?: string;
}

export function SmartCombobox({
  value,
  onChange,
  options,
  onAddOption,
  placeholder = "Chọn hoặc nhập...",
  addLabel = "Thêm mới",
  className = "",
}: SmartComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(value);
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.toLowerCase().includes(q));
  }, [options, query]);

  const exactMatch = useMemo(
    () =>
      options.some(
        (opt) => opt.trim().toLowerCase() === query.trim().toLowerCase()
      ),
    [options, query]
  );

  const handleSelect = (val: string) => {
    onChange(val);
    setQuery(val);
    setOpen(false);
  };

  const handleCreate = () => {
    const trimmed = query.trim();
    if (!trimmed) return;
    onAddOption?.(trimmed);
    onChange(trimmed);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative">
        <input
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            onChange(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          className="w-full pl-3 pr-8 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        />
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          tabIndex={-1}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
        >
          <ChevronDown className="w-4 h-4" />
        </button>
      </div>

      {open && (
        <div className="absolute z-40 mt-1 w-full max-h-56 overflow-y-auto rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-[#18181B] shadow-lg py-1 text-sm">
          {filtered.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => handleSelect(opt)}
              className={`w-full text-left px-3 py-1.5 hover:bg-blue-50 dark:hover:bg-blue-950/50 cursor-pointer ${
                opt === value
                  ? "bg-blue-50/80 text-[#2563EB] font-medium dark:bg-blue-950/40 dark:text-blue-400"
                  : "text-slate-700 dark:text-zinc-200"
              }`}
            >
              {opt}
            </button>
          ))}

          {query.trim() && !exactMatch && (
            <button
              type="button"
              onClick={handleCreate}
              className="w-full text-left px-3 py-2 border-t border-slate-100 dark:border-zinc-800 text-[#2563EB] dark:text-blue-400 font-medium flex items-center gap-1.5 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {addLabel}: &ldquo;{query.trim()}&rdquo;
            </button>
          )}

          {filtered.length === 0 && !query.trim() && (
            <div className="px-3 py-2 text-xs text-slate-400">
              Nhập để tìm hoặc thêm mới...
            </div>
          )}
        </div>
      )}
    </div>
  );
}
