import { useState, useRef, useEffect } from "react";
import {
  FileText,
  ThumbsUp,
  ThumbsDown,
  Send,
  Bot,
  SlidersHorizontal,
} from "lucide-react";
import { Message } from "./ui/message";
import { Bubble, BubbleContent } from "./ui/bubble";
import {
  MessageScroller,
  MessageScrollerProvider,
  MessageScrollerViewport,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerButton,
} from "./ui/message-scroller";
import { Button } from "./ui/button";
import { Configuration, type Controls } from "./preferences";
import { Modal } from "./shared";
import { suggestions, type Turn, type DocumentRecord } from "@/lib/demo";
import { streamChat } from "@/lib/client/chat";

export function ChatTurn({
  turn,
  name,
  feedback = false,
}: {
  turn: Turn;
  name: string;
  feedback?: boolean;
}) {
  const [vote, set] = useState(""),
    [openDoc, showDoc] = useState<DocumentRecord | null>(null),
    align = turn.user ? "end" : "start";
  const sources =
    turn.sources?.length
      ? turn.sources
      : turn.source
        ? [turn.source]
        : [];
  return (
    <Message align={align}>
      <div
        className={`flex w-full flex-col gap-2 ${turn.user ? "items-end" : ""}`}
      >
        <strong className="row break-all font-medium">
          {turn.user ? (
            name === "Forma support" ? (
              "Customer"
            ) : (
              "You"
            )
          ) : (
            <>
              <Bot className="text-primary" />
              {name || "Assistant"}
            </>
          )}
        </strong>
        <Bubble align={align} variant={turn.user ? "tinted" : "muted"}>
          <BubbleContent>
            <span className={turn.error ? "text-destructive" : undefined}>
              {turn.text || "Thinking…"}
            </span>
          </BubbleContent>
        </Bubble>
        {turn.unsupported && !turn.error && (
          <small className="text-muted-foreground">
            Not grounded in the knowledge base
          </small>
        )}
        {sources.length > 0 && (
          <div className="flex w-full flex-col gap-2">
            {sources.map((source) => (
              <button
                key={source.serverId || source.id}
                onClick={() => showDoc(source)}
                className="row rounded-lg border p-3 text-left text-primary hover:bg-muted"
              >
                <FileText />
                {source.name}
              </button>
            ))}
          </div>
        )}
        <Modal
          title={openDoc ? openDoc.name : ""}
          close={() => showDoc(null)}
        >
          {openDoc && (
            <p className="whitespace-pre-wrap">{openDoc.body}</p>
          )}
        </Modal>
        {!turn.user && feedback && !turn.error && (
          <div className="row">
            {[ThumbsUp, ThumbsDown].map((Icon, i) => {
              const label = i ? "Not helpful" : "Helpful";
              return (
                <button
                  className="icon aria-pressed:bg-muted aria-pressed:text-primary"
                  key={label}
                  aria-pressed={vote === label}
                  aria-label={label}
                  onClick={() => set(vote === label ? "" : label)}
                >
                  <Icon />
                </button>
              );
            })}
            {vote && <small role="status">Feedback noted</small>}
          </div>
        )}
      </div>
    </Message>
  );
}

export function Playground({
  docs,
  prefs,
  set,
  empty,
}: Controls & { docs: DocumentRecord[]; empty: boolean }) {
  const [messages, update] = useState<Turn[]>(() => (empty ? [] : [])),
    [busy, loading] = useState(false),
    [input, type] = useState(""),
    [open, show] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const draft = useRef<{
    text: string;
    sources?: DocumentRecord[];
    unsupported?: boolean;
  }>({ text: "" });
  useEffect(() => () => controller.current?.abort(), []);
  void docs;

  async function send(q: string) {
    if (!q.trim() || busy) return;
    controller.current?.abort();
    controller.current = new AbortController();
    const signal = controller.current.signal;
    const prior = messages.filter((m) => !m.error);
    const start = [...prior, { user: true, text: q.trim() }];
    draft.current = { text: "" };
    update([...start, { text: "" }]);
    type("");
    loading(true);

    const paint = () =>
      update([
        ...start,
        {
          text: draft.current.text,
          sources: draft.current.sources,
          source: draft.current.sources?.[0],
          unsupported: draft.current.unsupported,
        },
      ]);

    try {
      await streamChat(q.trim(), prior, prefs, signal, {
        onDelta: (text) => {
          draft.current.text = text;
          paint();
        },
        onCitations: (sources, meta) => {
          draft.current.sources = sources;
          draft.current.unsupported = meta.unsupported || !meta.grounded;
          paint();
        },
        onError: (message) => {
          update([...start, { text: message, error: true }]);
          loading(false);
        },
        onDone: () => {
          if (!signal.aborted) loading(false);
        },
      });
    } catch (error) {
      if (signal.aborted) return;
      update([
        ...start,
        {
          text:
            error instanceof Error
              ? error.message
              : "Request failed. No simulated fallback is used.",
          error: true,
        },
      ]);
      loading(false);
    }
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_330px]">
      <section className="panel flex h-[max(530px,calc(100dvh-190px))] flex-col">
        <div className="between border-b px-4 py-3">
          <span className="row">
            <span className="pill text-primary">Live</span>
            {prefs.model}
          </span>
          <button
            className="icon xl:hidden"
            aria-label="Configuration"
            onClick={() => show(true)}
          >
            <SlidersHorizontal />
          </button>
        </div>
        <MessageScrollerProvider>
          <MessageScroller>
            <MessageScrollerViewport>
              <MessageScrollerContent className="p-5">
                {messages.length === 0 && (
                  <p>{prefs.greeting || "Ask a support question."}</p>
                )}
                {messages.map((turn, i) => (
                  <MessageScrollerItem key={i}>
                    <ChatTurn
                      turn={turn}
                      name={prefs.name}
                      feedback={!busy || i < messages.length - 1}
                    />
                  </MessageScrollerItem>
                ))}
              </MessageScrollerContent>
            </MessageScrollerViewport>
            <MessageScrollerButton />
          </MessageScroller>
        </MessageScrollerProvider>
        <div className="p-4">
          <div className="row mb-3 overflow-x-auto pb-1 sm:flex-wrap">
            {suggestions.map((q) => (
              <button
                disabled={busy}
                className="shrink-0 rounded-full border px-3 py-2 text-[13px] hover:bg-muted"
                key={q}
                onClick={() => send(q)}
              >
                {q}
              </button>
            ))}
          </div>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
          >
            <input
              aria-label="Message"
              placeholder="Ask a question…"
              value={input}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  (e.nativeEvent.isComposing || e.keyCode === 229)
                )
                  e.preventDefault();
              }}
              onChange={(e) => type(e.target.value)}
            />
            <Button
              type="submit"
              aria-label="Send message"
              disabled={busy || !input.trim()}
            >
              <Send />
            </Button>
          </form>
        </div>
      </section>
      <aside className="panel hidden p-5 xl:block">
        <h2 className="row mb-5">
          <SlidersHorizontal />
          Configuration
        </h2>
        <Configuration prefs={prefs} set={set} />
      </aside>
      <Modal title={open ? "Configuration" : ""} close={() => show(false)}>
        <Configuration prefs={prefs} set={set} />
      </Modal>
    </div>
  );
}
