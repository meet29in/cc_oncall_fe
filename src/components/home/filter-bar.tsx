"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Ellipsis, ListFilter, Search, Star } from "lucide-react";
import { useState } from "react";

import { DialogForm, FormDialog } from "@/components/dialog-form";
import { Field, fieldErrors } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup,
  DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTransientState } from "@/hooks/use-transient-state";
import { request } from "@/lib/api";
import { everyone, mine, sameFilter } from "@/lib/board";
import { useTeams } from "@/lib/directory";
import { queries } from "@/lib/queries";
import type { OnCallFilter, SavedFilter } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Favorites a click away, and the controls that make new ones. */
export function FilterBar({ filter, saved, onChange }: { filter: OnCallFilter; saved: SavedFilter[]; onChange: (filter: OnCallFilter) => void }) {
  const teams = useTeams();
  const [form, setForm] = useTransientState<{ favorite?: SavedFilter } | null>(null);
  const known = sameFilter(filter, mine) || sameFilter(filter, everyone) || saved.some((f) => sameFilter(f.filter, filter));
  const conditions = filter.teamIds.length + (filter.status ? 1 : 0);

  return (
    <div className="mb-3 flex flex-wrap items-center gap-1.5">
      <Chip pressed={sameFilter(filter, mine)} onClick={() => onChange(mine)}>Mine</Chip>
      <Chip pressed={sameFilter(filter, everyone)} onClick={() => onChange(everyone)}>Everyone</Chip>
      {saved.map((favorite) => {
        const pressed = sameFilter(filter, favorite.filter);
        return (
          <span key={favorite.id} className="inline-flex">
            <Chip pressed={pressed} onClick={() => onChange(favorite.filter)} className={pressed ? "rounded-r-none pr-2" : undefined}>
              <Star className={cn("size-3.5", favorite.isDefault && "fill-current")} aria-hidden /> {favorite.name}
              {favorite.isDefault && <span className="sr-only"> (shown first)</span>}
            </Chip>
            {pressed && <FavoriteMenu favorite={favorite} onRename={() => setForm({ favorite })} />}
          </span>
        );
      })}

      <div className="flex w-full items-center gap-1.5 sm:ml-auto sm:w-auto">
        {!known && <Button variant="ghost" onClick={() => setForm({})}><Star /> Save as favorite</Button>}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="bg-card">
              <ListFilter /> Filter{conditions > 0 && ` (${conditions})`}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuCheckboxItem checked={filter.mine} onSelect={keepOpen} onCheckedChange={(on) => onChange({ ...filter, mine: on })}>
              Only schedules I am in
            </DropdownMenuCheckboxItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Teams</DropdownMenuLabel>
            {[...teams.values()].map((team) => (
              <DropdownMenuCheckboxItem
                key={team.id}
                checked={filter.teamIds.includes(team.id)}
                onSelect={keepOpen}
                onCheckedChange={(on) => onChange({ ...filter, teamIds: on ? [...filter.teamIds, team.id] : filter.teamIds.filter((id) => id !== team.id) })}
              >
                {team.name}
              </DropdownMenuCheckboxItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Status</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={filter.status} onValueChange={(status) => onChange({ ...filter, status: status as OnCallFilter["status"] })}>
              <DropdownMenuRadioItem value="" onSelect={keepOpen}>Any</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="on_call_now" onSelect={keepOpen}>I am on call now</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="has_gaps" onSelect={keepOpen}>Has gaps this week</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        <div className="relative flex-1 sm:w-44">
          <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            aria-label="Search schedules, teams and people"
            placeholder="Search"
            className="bg-card pl-8"
            value={filter.query}
            onChange={(event) => onChange({ ...filter, query: event.target.value })}
          />
        </div>
      </div>
      <FormDialog open={form !== null} onClose={() => setForm(null)}>
        <FavoriteForm favorite={form?.favorite} filter={filter} onClose={() => setForm(null)} />
      </FormDialog>
    </div>
  );
}

const keepOpen = (event: Event) => event.preventDefault();

function Chip({ pressed, className, ...props }: React.ComponentProps<"button"> & { pressed: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full border bg-card px-3 text-sm outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50",
        pressed && "border-primary bg-primary font-semibold text-primary-foreground hover:bg-primary",
        className,
      )}
      {...props}
    />
  );
}

function useFilters() {
  const client = useQueryClient();
  const { queryKey } = queries.savedFilters;
  return { refresh: () => client.invalidateQueries({ queryKey }) };
}

function FavoriteMenu({ favorite, onRename }: { favorite: SavedFilter; onRename: () => void }) {
  const { refresh } = useFilters();
  const { name, filter, isDefault } = favorite;
  const setDefault = useMutation({
    mutationFn: () => request("PUT", `/me/filters/${favorite.id}`, { name, filter, isDefault: !isDefault }),
    onSuccess: refresh,
  });
  const remove = useMutation({ mutationFn: () => request("DELETE", `/me/filters/${favorite.id}`), onSuccess: refresh });
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Change favorite ${name}`}
        className="grid h-8 place-items-center rounded-r-full border border-l-0 border-primary bg-primary pr-2.5 pl-1 text-primary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Ellipsis className="size-4" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56">
        <DropdownMenuItem onSelect={() => setDefault.mutate()}>{isDefault ? "Stop showing first" : "Show first on this page"}</DropdownMenuItem>
        <DropdownMenuItem onSelect={onRename}>Rename…</DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={() => remove.mutate()}>Remove favorite</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function FavoriteForm({ favorite, filter, onClose }: { favorite?: SavedFilter; filter: OnCallFilter; onClose: () => void }) {
  const { refresh } = useFilters();
  const [name, setName] = useState(favorite?.name ?? "");
  const [isDefault, setDefault] = useState(favorite?.isDefault ?? false);
  const save = useMutation({
    mutationFn: () => {
      const body = { name, filter: favorite?.filter ?? { ...filter, query: filter.query.trim() }, isDefault };
      return favorite ? request("PUT", `/me/filters/${favorite.id}`, body) : request("POST", "/me/filters", body);
    },
    onSuccess: async () => {
      await refresh();
      onClose();
    },
  });
  return (
    <DialogForm
      title={favorite ? "Rename favorite" : "Save as favorite"}
      description="Favorites are yours alone, and follow you to any device."
      submit="Save"
      pending={save.isPending}
      onSubmit={() => save.mutate()}
      onCancel={onClose}
    >
      <Field label="Name" error={fieldErrors(save.error).name}>
        {(control) => <Input {...control} autoFocus maxLength={40} value={name} onChange={(event) => setName(event.target.value)} />}
      </Field>
      <Label className="font-normal">
        <Checkbox checked={isDefault} onCheckedChange={(on) => setDefault(on === true)} /> Show first when I open this page
      </Label>
    </DialogForm>
  );
}
