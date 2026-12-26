"use client";

import { ChevronsUpDown } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export interface Option {
  value: string;
  label: string;
  hint?: string;
  icon?: React.ReactNode;
  /** What a search should also find it by. */
  keywords?: string[];
}

export interface OptionGroup {
  heading?: string;
  options: Option[];
}

/** A searchable list behind a button. */
export function Combobox({ groups, value, display, onChange, placeholder, search, children, id, invalid, disabled, className, "aria-label": label }: {
  groups: OptionGroup[];
  value?: string;
  /** What the button says for the value, if not its label in the list. */
  display?: string;
  onChange: (value: string) => void;
  /** What the button says until something is chosen. */
  placeholder?: string;
  /** What the search box says. */
  search: string;
  /** Takes the place of the usual button. */
  children?: React.ReactElement;
  id?: string;
  invalid?: boolean;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = groups.flatMap((g) => g.options).find((o) => o.value === value);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {children ?? (
          <Button
            type="button"
            id={id}
            variant="outline"
            role="combobox"
            aria-expanded={open}
            aria-invalid={invalid}
            aria-label={label}
            disabled={disabled}
            className={cn("justify-between bg-transparent font-normal", className)}
          >
            <span className={cn("flex min-w-0 items-center gap-1.5", !selected && "text-muted-foreground")}>
              {selected?.icon}
              <span className="truncate">{(selected && display) ?? selected?.label ?? placeholder}</span>
            </span>
            <ChevronsUpDown className="text-muted-foreground" />
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-0">
        <Command>
          <CommandInput placeholder={search} />
          <CommandList>
            <CommandEmpty>Nothing matches.</CommandEmpty>
            {groups.map(({ heading, options }, i) => options.length > 0 && (
              <CommandGroup key={heading ?? i} heading={heading}>
                {options.map((option) => (
                  <CommandItem
                    key={option.value}
                    data-checked={option.value === value}
                    value={`${heading ?? i} ${option.value}`}
                    keywords={[option.label, option.hint ?? "", ...(option.keywords ?? [])]}
                    onSelect={() => {
                      onChange(option.value);
                      setOpen(false);
                    }}
                  >
                    {option.icon}
                    {/* A hint that does not fit beside the label goes below it. */}
                    <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
                      <span className="max-w-full flex-auto truncate">{option.label}</span>
                      {option.hint && <span className="max-w-full truncate text-xs text-muted-foreground">{option.hint}</span>}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
