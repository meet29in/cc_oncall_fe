"use client";

import { CopyButton } from "@/components/copy-button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Service } from "@/lib/types";

import { snippetsFor } from "./snippets";

export function SetupDialog({ service, onClose }: { service: Service | null; onClose: () => void }) {
  return (
    <Dialog open={service !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">{service?.integrationKey && <Setup service={service} integrationKey={service.integrationKey} />}</DialogContent>
    </Dialog>
  );
}

function Setup({ service, integrationKey }: { service: Service; integrationKey: string }) {
  const snippets = snippetsFor(window.location.origin, integrationKey);
  return (
    <>
      <DialogHeader>
        <DialogTitle>Send alerts to {service.name}</DialogTitle>
        <DialogDescription>The key belongs to this service. Anyone who has it can page the people on call, so treat it as a password.</DialogDescription>
      </DialogHeader>
      <Tabs defaultValue={snippets[0].id} className="min-w-0">
        <TabsList className="max-w-full justify-start overflow-x-auto">{snippets.map((s) => <TabsTrigger key={s.id} value={s.id}>{s.name}</TabsTrigger>)}</TabsList>
        {snippets.map((snippet) => (
          <TabsContent key={snippet.id} value={snippet.id} className="mt-2 grid min-w-0 gap-4">
            <p>{snippet.steps}</p>
            {snippet.blocks.map(({ label, text }) => (
              <div key={label} className="min-w-0">
                <div className="mb-1.5 flex items-end justify-between gap-2">
                  <p className="font-medium">{label}</p>
                  <CopyButton text={text} label="Copy" size="sm" aria-label={`Copy ${label}`} />
                </div>
                <pre className="overflow-x-auto rounded-lg border bg-muted px-3 py-2.5 text-xs leading-relaxed">{text}</pre>
              </div>
            ))}
          </TabsContent>
        ))}
      </Tabs>
    </>
  );
}
