"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, Plus, TriangleAlert, X } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { toast } from "sonner";

import { fieldErrors } from "@/components/field";
import { Panel, Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { request } from "@/lib/api";
import { channelInfo, channelName } from "@/lib/channels";
import { useSession } from "@/lib/directory";
import { queries } from "@/lib/queries";
import { channels, type Channel, type NotificationRule, type User } from "@/lib/types";

export function NotificationRules() {
  const { data: rules } = useQuery(queries.notificationRules);
  return (
    <Section title="How to page you" note="From the moment an incident reaches you, until you acknowledge it">
      {rules ? <RulesForm key={JSON.stringify(rules)} saved={rules} /> : <Skeleton className="h-60" />}
    </Section>
  );
}

/** Why a channel would not reach someone, if it would not. */
function problemWith(channel: Channel, user: User, permission: NotificationPermission | null): string | null {
  if ((channel === "sms" || channel === "voice") && !user.phone) return "Add your phone number first";
  if (channel === "slack" && !user.slackUserId) return "Add your Slack member ID first";
  if (channel === "push" && permission !== null && permission !== "granted") return "Allow notifications in this browser";
  return null;
}

function RulesForm({ saved }: { saved: NotificationRule[] }) {
  const client = useQueryClient();
  const { user, mockedChannels } = useSession();
  const [permission, allow] = useNotificationPermission();
  const [rules, setRules] = useState(saved);
  const save = useMutation({
    mutationFn: () => request("PUT", "/me/notification-rules", rules),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: queries.notificationRules.queryKey });
      toast.success("You will be paged this way from now on");
    },
  });
  const errors = fieldErrors(save.error);
  const change = (i: number, next: Partial<NotificationRule>) => setRules(rules.with(i, { ...rules[i], ...next }));
  const dirty = JSON.stringify(rules) !== JSON.stringify(saved);
  const mocked = mockedChannels.filter((channel) => rules.some((rule) => rule.channel === channel)).map(channelName);

  return (
    <Panel>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <ol className="divide-y">
          {rules.map((rule, i) => {
            const problem = problemWith(rule.channel, user, permission);
            const error = errors[`rules.${i}`];
            return (
              <li key={i} className="px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Select value={rule.channel} onValueChange={(channel) => change(i, { channel: channel as Channel })}>
                    <SelectTrigger aria-label={`Channel ${i + 1}`} className="w-36"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {channels.map((channel) => {
                        const { label, icon: Icon } = channelInfo[channel];
                        return <SelectItem key={channel} value={channel}><Icon className="text-muted-foreground" /> {label}</SelectItem>;
                      })}
                    </SelectContent>
                  </Select>
                  after
                  <Input
                    type="number" min={0} max={120} className="w-20" aria-label={`Minutes before channel ${i + 1}`}
                    value={Number.isNaN(rule.delayMinutes) ? "" : rule.delayMinutes} onChange={(e) => change(i, { delayMinutes: e.target.valueAsNumber })}
                  />
                  {rule.delayMinutes === 1 ? "minute" : "minutes"}
                  <span className="text-muted-foreground">{rule.delayMinutes === 0 && "At once"}</span>
                  <Button type="button" variant="ghost" size="icon-sm" className="ml-auto" aria-label={`Remove channel ${i + 1}`} disabled={rules.length === 1} onClick={() => setRules(rules.toSpliced(i, 1))}><X /></Button>
                </div>
                {error && <p role="alert" className="mt-1 text-xs text-alarm">{error}</p>}
                {problem && (
                  <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-caution">
                    <TriangleAlert className="size-3.5" aria-hidden /> {problem}
                    {rule.channel === "push" && permission === "default" && <Button type="button" variant="outline" size="xs" className="text-foreground" onClick={allow}><BellRing /> Allow</Button>}
                    {rule.channel === "push" && permission === "denied" && "in its site settings"}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
        <div className="flex flex-wrap items-center gap-2 border-t p-4">
          <Button type="button" variant="outline" size="lg" disabled={rules.length >= 10} onClick={() => setRules([...rules, { channel: "voice", delayMinutes: 5 }])}><Plus /> Add another way</Button>
          <Button type="submit" size="lg" className="ml-auto" disabled={save.isPending || !dirty}>Save changes</Button>
        </div>
        {errors.rules && <p role="alert" className="px-4 pb-4 text-sm text-alarm">{errors.rules}</p>}
        <div className="grid gap-1 border-t px-4 py-3 text-xs text-muted-foreground">
          <p>Push reaches this app in any browser tab you have open, so pair it with something that works when your laptop is shut.</p>
          {mocked.length > 0 && <p className="text-caution">This server only simulates {new Intl.ListFormat("en-GB").format(mocked)}. Nothing is really sent until an admin connects a provider.</p>}
        </div>
      </form>
    </Panel>
  );
}

/** The browser does not say when this changes, so asking for it is when we look again. */
function useNotificationPermission(): [NotificationPermission | null, () => void] {
  const [, refresh] = useState(0);
  const permission = useSyncExternalStore(
    () => () => {},
    () => ("Notification" in window ? Notification.permission : "denied"),
    () => null,
  );
  return [permission, () => void Notification.requestPermission().then(() => refresh((n) => n + 1))];
}
