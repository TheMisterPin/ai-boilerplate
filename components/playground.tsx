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
import { stream, respond } from "@/lib/simulation";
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
    [open, show] = useState(false),
    align = turn.user ? "end" : "start";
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
          <BubbleContent>{turn.text || "Thinking…"}</BubbleContent>
        </Bubble>
        {turn.source && (
          <>
            <button
              onClick={() => show(true)}
              className="row rounded-lg border p-3 text-left text-primary hover:bg-muted"
            >
              <FileText />
              {turn.source.name}
            </button>
            <Modal
              title={open ? turn.source.name : ""}
              close={() => show(false)}
            >
              <p>{turn.source.body}</p>
            </Modal>
          </>
        )}
        {!turn.user && feedback && (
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
  const [messages, update] = useState<Turn[]>(() =>
      empty
        ? []
        : [
            {
              user: true,
              text: "What’s your return policy? Can I return a bag I ordered online?",
            },
            respond("return", prefs, docs),
          ],
    ),
    [busy, loading] = useState(false),
    [input, type] = useState(""),
    [open, show] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  async function send(q: string) {
    if (!q.trim() || busy) return;
    controller.current = new AbortController();
    const signal = controller.current.signal;
    const start = [...messages, { user: true, text: q.trim() }];
    update([...start, { text: "" }]);
    type("");
    loading(true);
    await stream(
      respond(q, prefs, docs),
      (turn) => update([...start, turn]),
      signal,
    );
    if (!signal.aborted) loading(false);
  }
  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_330px]">
      <section className="panel flex h-[max(530px,calc(100dvh-190px))] flex-col">
        <div className="between border-b px-4 py-3">
          <span className="row">
            <span className="pill text-primary">Simulation</span>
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
