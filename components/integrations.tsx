import { useState } from "react";
import {
  BrainCircuit,
  Waypoints,
  Zap,
  Sparkles,
  Cpu,
  Workflow,
  Hash,
  Webhook,
} from "lucide-react";
import type { Integration } from "@/lib/demo";
import { Button } from "./ui/button";
import { Modal, Toggle, Select } from "./shared";
export function Integrations({
  items,
  save,
}: {
  items: Integration[];
  save: (items: Integration[]) => void;
}) {
  const [draft, set] = useState<Integration>(),
    [notice, notify] = useState("");
  return (
    <div className="stack">
      <p>
        Demo integrations only. Connections are simulated and never send data.
      </p>
      <div role="status" className="empty:hidden text-success">
        {notice}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item, i) => {
          const Icon = [
            BrainCircuit,
            Waypoints,
            Zap,
            Sparkles,
            Cpu,
            Workflow,
            Hash,
            Webhook,
          ][i];
          return (
            <section key={item.name} className="panel stack p-5">
              <div className="between">
                <div className="tile text-primary">
                  <Icon />
                </div>
                <span
                  className={
                    item.connected
                      ? "pill text-success"
                      : "pill text-muted-foreground"
                  }
                >
                  {item.connected ? "Demo connected" : "Not connected"}
                </span>
              </div>
              <div className="flex-1">
                <h2>{item.name}</h2>
                <p className="mt-1">{item.description}</p>
              </div>
              <Button
                variant="outline"
                aria-label={`Configure ${item.name}`}
                onClick={() => {
                  notify("");
                  set(item);
                }}
              >
                Configure
              </Button>
            </section>
          );
        })}
      </div>
      <Modal
        title={draft ? draft.name + " · Demo integration" : ""}
        close={() => set(undefined)}
      >
        {draft && (
          <>
            <p>
              This is a simulated connection. No external access is requested.
            </p>
            <Toggle
              label="Demo connection"
              value={draft.connected}
              change={(connected) => set({ ...draft, connected })}
            />
            <label>
              Demo scope
              <Select
                label="Demo scope"
                value={draft.scope}
                options={["Playground", "Conversations", "Entire workspace"]}
                onChange={(scope) => set({ ...draft, scope })}
              />
            </label>
            <Button
              onClick={() => {
                save(items.map((i) => (i.name === draft.name ? draft : i)));
                notify(`${draft.name} demo settings saved.`);
                set(undefined);
              }}
            >
              Save changes
            </Button>
          </>
        )}
      </Modal>
    </div>
  );
}
