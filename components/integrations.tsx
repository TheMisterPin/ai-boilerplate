import { useEffect, useState } from "react";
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

const ICONS = [
  BrainCircuit,
  Waypoints,
  Zap,
  Sparkles,
  Cpu,
  Workflow,
  Hash,
  Webhook,
];

function statusLabel(item: Integration) {
  if (item.status === "configured") return "Configured";
  if (item.status === "available") return "Available";
  return "Simulated";
}

function statusClass(item: Integration) {
  if (item.status === "configured") return "pill text-success";
  if (item.status === "available") return "pill text-primary";
  return "pill text-muted-foreground";
}

export function Integrations({
  items,
  save,
}: {
  items: Integration[];
  save: (items: Integration[]) => void;
}) {
  const [draft, set] = useState<Integration>(),
    [notice, notify] = useState(""),
    [testUrl, setUrl] = useState(""),
    [testing, setTesting] = useState(false);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((data) => {
        const providers = data.providers as Record<
          string,
          { configured: boolean }
        >;
        const webhookConfigured = data.webhook?.status === "configured";
        save(
          items.map((item) => {
            if (item.kind === "simulated") return item;
            if (item.kind === "webhook") {
              return {
                ...item,
                status: webhookConfigured ? "configured" : "available",
                connected: webhookConfigured,
              };
            }
            const key = item.name
              .replace("Google Gemini", "gemini")
              .replace("NVIDIA", "nvidia")
              .replace("OpenRouter", "openrouter")
              .replace("OpenAI", "openai")
              .replace("Groq", "groq")
              .toLowerCase();
            const configured = Boolean(providers?.[key]?.configured);
            return {
              ...item,
              status: configured ? "configured" : "available",
              connected: configured,
            };
          }),
        );
      })
      .catch(() => undefined);
    // Sync once on mount from server credential status.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function testWebhook() {
    setTesting(true);
    notify("");
    try {
      const res = await fetch("/api/webhook/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(testUrl.trim() ? { url: testUrl.trim() } : {}),
      });
      const body = await res.json();
      if (!res.ok) {
        notify(body?.error?.message || "Webhook test failed.");
      } else {
        notify("Webhook delivered successfully.");
      }
    } catch {
      notify("Webhook test failed.");
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="stack">
      <p>
        Provider cards reflect server-side credentials. Only the outbound
        webhook sends data. Slack remains simulated in this MVP.
      </p>
      <div
        role="status"
        className="empty:hidden text-success data-[err=true]:text-destructive"
        data-err={notice.toLowerCase().includes("fail") || undefined}
      >
        {notice}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item, i) => {
          const Icon = ICONS[i] || Webhook;
          return (
            <section key={item.name} className="panel stack p-5">
              <div className="between">
                <div className="tile text-primary">
                  <Icon />
                </div>
                <span className={statusClass(item)}>{statusLabel(item)}</span>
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
        title={
          draft
            ? `${draft.name} · ${draft.status === "simulated" ? "Simulated" : "Integration"}`
            : ""
        }
        close={() => set(undefined)}
      >
        {draft && (
          <>
            {draft.kind === "simulated" && (
              <p>
                This integration is not connected in the MVP. It is shown for
                portfolio completeness only.
              </p>
            )}
            {draft.kind === "provider" && (
              <p>
                Configure the matching server environment variable (see
                `.env.example`). Credentials never ship to the browser.
              </p>
            )}
            {draft.kind === "webhook" && (
              <>
                <p>
                  Set <code>WEBHOOK_URL</code> (and optional{" "}
                  <code>WEBHOOK_SECRET</code>) for automatic playground events,
                  or paste a one-off HTTPS URL to test delivery to n8n.
                </p>
                <label>
                  Test webhook URL
                  <input
                    value={testUrl}
                    placeholder="https://n8n.example/webhook/..."
                    onChange={(e) => setUrl(e.target.value)}
                  />
                </label>
                <Button disabled={testing} onClick={testWebhook}>
                  {testing ? "Sending…" : "Send test event"}
                </Button>
              </>
            )}
            {draft.kind !== "webhook" && (
              <>
                <Toggle
                  label={
                    draft.status === "simulated"
                      ? "Demo connection"
                      : "Marked connected in UI"
                  }
                  value={draft.connected}
                  change={(connected) => set({ ...draft, connected })}
                />
                <label>
                  Scope
                  <Select
                    label="Scope"
                    value={draft.scope}
                    options={["Playground", "Conversations", "Entire workspace"]}
                    onChange={(scope) => set({ ...draft, scope })}
                  />
                </label>
                <Button
                  onClick={() => {
                    save(items.map((i) => (i.name === draft.name ? draft : i)));
                    notify(`${draft.name} settings saved locally.`);
                    set(undefined);
                  }}
                >
                  Save changes
                </Button>
              </>
            )}
          </>
        )}
      </Modal>
    </div>
  );
}
