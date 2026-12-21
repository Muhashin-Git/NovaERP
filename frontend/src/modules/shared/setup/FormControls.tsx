"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { APPLE_POPOVER_VARIANTS, APPLE_TOGGLE_SPRING } from "@/config/motion";
import { INPUT_CLASS } from "./styles";

export interface SelectOption {
  value: string;
  label: string;
  code?: string;
  sublabel?: string;
}

interface SearchableSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  disabled?: boolean;
  id?: string;
}

export function SearchableSelect({
  value,
  onChange,
  options,
  placeholder = "Select an option...",
  searchPlaceholder = "Type to search...",
  emptyMessage = "No matching options",
  emptyActionLabel,
  onEmptyAction,
  disabled = false,
  id,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightIndex, setHighlightIndex] = useState(0);
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.code && opt.code.toLowerCase().includes(q)) ||
        (opt.sublabel && opt.sublabel.toLowerCase().includes(q)) ||
        opt.value.toLowerCase().includes(q)
    );
  }, [options, query]);

  const updateMenuPosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const estimatedHeight = 250;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openAbove = spaceBelow < estimatedHeight && rect.top > estimatedHeight;

    setMenuStyle({
      position: "fixed",
      left: rect.left,
      width: rect.width,
      top: openAbove ? undefined : rect.bottom + 6,
      bottom: openAbove ? window.innerHeight - rect.top + 6 : undefined,
      zIndex: 90,
    });
  };

  useEffect(() => {
    if (!open) return;
    updateMenuPosition();
    setHighlightIndex(0);

    const frame = requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });

    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleScrollOrResize = () => updateMenuPosition();

    document.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("scroll", handleScrollOrResize, true);

    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
    };
  }, [open]);

  const handleSelect = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
    setQuery("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }

    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIndex((prev) =>
        filteredOptions.length === 0 ? 0 : (prev + 1) % filteredOptions.length
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIndex((prev) =>
        filteredOptions.length === 0
          ? 0
          : (prev - 1 + filteredOptions.length) % filteredOptions.length
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const picked = filteredOptions[highlightIndex];
      if (picked) {
        handleSelect(picked.value);
      }
    }
  };

  const displayLabel = selectedOption
    ? selectedOption.code
      ? `${selectedOption.code} — ${selectedOption.label}`
      : selectedOption.label
    : value
    ? `ID #${value}`
    : "";

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className={`${INPUT_CLASS} flex items-center justify-between gap-2 text-left ${
          disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"
        }`}
      >
        <span
          className={`truncate ${
            displayLabel
              ? "text-slate-900 dark:text-emerald-50 font-medium"
              : "text-slate-400 dark:text-emerald-200/45"
          }`}
        >
          {displayLabel || placeholder}
        </span>
        <span className="flex items-center gap-1 shrink-0">
          {value && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              aria-label="Clear selection"
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
                setQuery("");
              }}
              className="rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-emerald-100 hover:bg-slate-200/70 dark:hover:bg-emerald-300/15 transition"
            >
              <X className="h-3 w-3" />
            </span>
          )}
          <ChevronDown
            className={`h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/55 transition-transform ${
              open ? "rotate-180" : ""
            }`}
          />
        </span>
      </button>

      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                ref={menuRef}
                style={menuStyle}
                variants={APPLE_POPOVER_VARIANTS}
                initial="hidden"
                animate="visible"
                exit="exit"
                onKeyDown={handleKeyDown}
                className="rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.18] bg-white/95 dark:bg-[#09201a]/95 backdrop-blur-xl shadow-xl overflow-hidden origin-top will-change-transform"
              >
                <div className="p-2 border-b border-slate-200/75 dark:border-emerald-300/[0.1]">
                  <div className="relative">
                    <Search className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/55 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setHighlightIndex(0);
                      }}
                      placeholder={searchPlaceholder}
                      className="w-full rounded-lg border border-slate-200/85 dark:border-emerald-300/[0.14] bg-slate-50/90 dark:bg-emerald-300/[0.05] pl-8 pr-2.5 py-1.5 text-xs text-slate-900 dark:text-emerald-50 placeholder:text-slate-400 dark:placeholder:text-emerald-200/45 focus:bg-white dark:focus:bg-[#0c241e] focus:border-indigo-400 dark:focus:border-emerald-400/50 focus:outline-none"
                    />
                  </div>
                </div>

                <div role="listbox" className="max-h-48 overflow-y-auto py-1">
                  {filteredOptions.length === 0 ? (
                    <div className="px-3 py-4 text-center space-y-1.5">
                      <div className="text-[11.5px] text-slate-500 dark:text-emerald-200/60">
                        {emptyMessage}
                      </div>
                      {emptyActionLabel && onEmptyAction && (
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            onEmptyAction();
                          }}
                          className="text-[11px] font-semibold text-indigo-600 dark:text-emerald-300 hover:underline"
                        >
                          {emptyActionLabel}
                        </button>
                      )}
                    </div>
                  ) : (
                    filteredOptions.map((opt, idx) => {
                      const isSelected = opt.value === value;
                      const isHighlighted = idx === highlightIndex;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onMouseEnter={() => setHighlightIndex(idx)}
                          onClick={() => handleSelect(opt.value)}
                          className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                            isSelected
                              ? "bg-indigo-50/90 dark:bg-emerald-500/15 text-indigo-700 dark:text-emerald-200 font-semibold"
                              : isHighlighted
                              ? "bg-slate-100/85 dark:bg-emerald-300/[0.08] text-slate-900 dark:text-emerald-50"
                              : "text-slate-700 dark:text-emerald-100/85"
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="truncate flex items-center gap-1.5">
                              {opt.code && (
                                <span className="font-mono text-[10.5px] font-semibold text-indigo-600 dark:text-emerald-300 shrink-0">
                                  {opt.code}
                                </span>
                              )}
                              <span className="truncate">{opt.label}</span>
                            </div>
                            {opt.sublabel && (
                              <div className="text-[10.5px] text-slate-400 dark:text-emerald-200/50 truncate">
                                {opt.sublabel}
                              </div>
                            )}
                          </div>
                          {isSelected && (
                            <Check className="h-3.5 w-3.5 text-indigo-600 dark:text-emerald-300 shrink-0" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}

interface ToggleSwitchProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export function ToggleSwitch({
  label,
  description,
  checked,
  onChange,
  disabled = false,
}: ToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      className={`group flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition-all ${
        checked
          ? "border-indigo-200/90 dark:border-emerald-400/30 bg-indigo-50/50 dark:bg-emerald-500/[0.09]"
          : "border-slate-200/85 dark:border-emerald-300/[0.12] bg-slate-50/70 dark:bg-emerald-300/[0.03] hover:border-slate-300 dark:hover:border-emerald-300/[0.2]"
      } ${disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}
    >
      <div className="min-w-0">
        <div className="text-xs font-semibold text-slate-800 dark:text-emerald-50">
          {label}
        </div>
        {description && (
          <div className="text-[10.5px] text-slate-500 dark:text-emerald-200/55 truncate">
            {description}
          </div>
        )}
      </div>
      <span
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full p-[3px] transition-colors duration-200 ${
          checked
            ? "justify-end bg-indigo-600 dark:bg-emerald-500"
            : "justify-start bg-slate-300 dark:bg-emerald-300/20"
        }`}
      >
        <motion.span
          layout
          transition={APPLE_TOGGLE_SPRING}
          className="inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm"
        />
      </span>
    </button>
  );
}
