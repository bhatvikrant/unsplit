import { Check, ChevronDown, ChevronsUpDown } from "lucide-react";
import { useState } from "react";
import { CATEGORY_GROUPS, categoryBySlug } from "@convex/lib/categories";
import { CURRENCIES, currencySymbol } from "@convex/lib/currencies";
import { CategoryIcon } from "@/components/common/Misc";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { PickerGroup, PickerItem, PickerLabel, PickerSheet } from "@/components/ui/picker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { usePhone } from "@/lib/media";
import { cn } from "@/lib/utils";

/** Searchable currency list: a Command popover on desktop, a picker sheet with search on phones. */
export function CurrencyPicker({ value, onValueChange, className, variant = "default", id }: { value: string; onValueChange: (code: string) => void; className?: string; id?: string; /** `compact`: the code alone. `symbol`: the trigger is just the currency's symbol, for sitting in front of an amount. */ variant?: "default" | "compact" | "symbol" }) {
  const compact = variant === "compact";
  const [open, setOpen] = useState(false);
  const phone = usePhone();
  const symbolTrigger = variant === "symbol" ? (
    <button type="button" id={id} role="combobox" aria-expanded={open} aria-label={`Currency: ${value}`} title="Change currency" className={cn("text-text-faint hover:text-text-muted active:bg-surface-2 flex min-h-11 shrink-0 items-center gap-0.5 rounded-lg px-1 font-medium select-none", className)}>
      <span className="text-2xl">{currencySymbol(value)}</span>
      <ChevronDown className="size-3.5" />
    </button>
  ) : null;
  if (phone) {
    return (
      <PickerSheet
        open={open}
        onOpenChange={setOpen}
        title="Currency"
        value={value}
        onValueChange={onValueChange}
        searchable
        searchPlaceholder="Search currencies"
        trigger={symbolTrigger ?? (
          <Button type="button" id={id} variant="outline" role="combobox" aria-expanded={open} aria-label={`Currency: ${value}`} className={cn("shadow-ring h-11 justify-between font-medium select-none", compact ? "w-[84px] px-2" : "w-[120px]", className)}>
            <span className="tnum">{compact ? value : `${currencySymbol(value)} ${value}`}</span>
            <ChevronsUpDown className="text-text-faint size-3.5" />
          </Button>
        )}
      >
        {CURRENCIES.map((c) => (
          <PickerItem key={c.code} value={c.code} keywords={c.name} meta={c.symbol}>
            <span className="tnum w-12 shrink-0 font-medium">{c.code}</span>
            <span className="text-text-muted truncate">{c.name}</span>
          </PickerItem>
        ))}
      </PickerSheet>
    );
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {symbolTrigger ?? (
          <Button type="button" id={id} variant="outline" role="combobox" aria-expanded={open} aria-label={`Currency: ${value}`} className={cn("shadow-ring justify-between font-medium", compact ? "w-[84px] px-2" : "w-[120px]", className)}>
            <span className="tnum">{compact ? value : `${currencySymbol(value)} ${value}`}</span>
            <ChevronsUpDown className="text-text-faint size-3.5" />
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent className="w-[260px] p-0" align="start">
        <Command label="Search currency">
          <CommandInput placeholder="Search currency…" />
          <CommandList>
            <CommandEmpty>No currency found.</CommandEmpty>
            <CommandGroup>
              {CURRENCIES.map((c) => (
                <CommandItem
                  key={c.code}
                  value={`${c.code} ${c.name}`}
                  onSelect={() => {
                    onValueChange(c.code);
                    setOpen(false);
                  }}
                >
                  <span className="w-10 font-medium">{c.code}</span>
                  <span className="text-text-muted truncate">{c.name}</span>
                  <span className="text-text-faint ml-auto">{c.symbol}</span>
                  {c.code === value ? <Check className="ml-1 size-4" /> : null}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/** Grouped category list with icon tiles: a Command popover on desktop, a picker sheet with search on phones. */
export function CategoryPicker({ value, onValueChange }: { value: string; onValueChange: (slug: string) => void }) {
  const [open, setOpen] = useState(false);
  const phone = usePhone();
  const cat = categoryBySlug(value);
  if (phone) {
    return (
      <PickerSheet
        open={open}
        onOpenChange={setOpen}
        title="Category"
        value={value}
        onValueChange={onValueChange}
        searchable
        searchPlaceholder="Search categories"
        trigger={
          <button type="button" role="combobox" aria-expanded={open} aria-label={`Category: ${cat.name}`} title={cat.name} className="flex size-11 shrink-0 items-center justify-center rounded-xl outline-none select-none focus-visible:ring-[3px] focus-visible:ring-ring active:opacity-70">
            <CategoryIcon slug={value} size="md" />
          </button>
        }
      >
        {CATEGORY_GROUPS.map((g) => (
          <PickerGroup key={g.slug}>
            <PickerLabel>{g.name}</PickerLabel>
            {g.children.map((c) => (
              <PickerItem key={c.slug} value={c.slug} keywords={g.name} icon={<CategoryIcon slug={c.slug} size="sm" />}>
                {c.name}
              </PickerItem>
            ))}
          </PickerGroup>
        ))}
      </PickerSheet>
    );
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" aria-label={`Category: ${cat.name}`} title={cat.name} className="pressable flex size-10 shrink-0 items-center justify-center rounded-xl outline-none hover:opacity-80 focus-visible:ring-[3px] focus-visible:ring-ring">
          <CategoryIcon slug={value} size="md" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[280px] p-0" align="start">
        <Command label="Search categories">
          <CommandInput placeholder="Search categories…" />
          <CommandList className="max-h-72">
            <CommandEmpty>No match.</CommandEmpty>
            {CATEGORY_GROUPS.map((g) => (
              <CommandGroup key={g.slug} heading={g.name}>
                {g.children.map((c) => (
                  <CommandItem
                    key={c.slug}
                    value={`${g.name} ${c.name}`}
                    onSelect={() => {
                      onValueChange(c.slug);
                      setOpen(false);
                    }}
                  >
                    <CategoryIcon slug={c.slug} size="sm" />
                    <span>{c.name}</span>
                    {c.slug === value ? <Check className="ml-auto size-4" /> : null}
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
