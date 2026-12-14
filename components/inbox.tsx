import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { conversations } from "@/lib/demo";
import { Filters, Status } from "./shared";
import { ChatTurn } from "./playground";
export function Inbox({ id }: { id?: number }) {
  const [chosen, set] = useState(id),
    [q, search] = useState(""),
    [status, filter] = useState("All statuses");
  const list = conversations.filter(
      (c) =>
        [c.name, ...c.history]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase()) &&
        (status === "All statuses" || (status === "Escalated") === c.escalated),
    ),
    active = list.find((c) => c.id === chosen) || list[0];
  return (
    <section className="panel grid min-h-[65dvh] md:grid-cols-[310px_1fr]">
      <div className={`${chosen ? "hidden md:block" : ""} border-r`}>
        <div className="p-4">
          <Filters
            query={q}
            search={search}
            status={status}
            filter={filter}
            options={["All statuses", "AI resolved", "Escalated"]}
          />
        </div>
        {list.map((c) => (
          <button
            key={c.id}
            className={`block w-full border-t p-4 text-left hover:bg-muted ${active === c ? "md:bg-primary/5" : ""}`}
            onClick={() => set(c.id)}
          >
            <div className="row">
              <img src={`/${c.id}.jpg`} className="avatar" alt="" />
              <b className="font-semibold">{c.name}</b>
              <small className="ml-auto">{c.time}</small>
            </div>
            <p className="my-2 truncate">{c.topic}</p>
            <Status escalated={c.escalated} />
          </button>
        ))}
        {!list.length && <p className="p-5">No conversations found.</p>}
      </div>
      {active && (
        <div className={`${!chosen ? "hidden md:block" : ""} min-w-0`}>
          <div className="between flex-wrap border-b p-5">
            <button className="link md:hidden" onClick={() => set(undefined)}>
              <ArrowLeft />
              Inbox
            </button>
            <div>
              <h2>{active.name}</h2>
              <p>
                {active.name.toLowerCase().replace(" ", ".")}@example.com ·{" "}
                {active.city}
              </p>
            </div>
            <Status escalated={active.escalated} />
          </div>
          <div className="stack p-5">
            <p className="text-sm text-muted-foreground">
              Sample inbox conversation for portfolio presentation — not a live
              transcript.
            </p>
            {active.history.map((text, i) => (
              <ChatTurn
                key={i}
                name="Forma support"
                turn={{ text, user: i % 2 === 0 }}
              />
            ))}
            <p className="text-center">
              {active.escalated
                ? "Escalated to human support"
                : "Resolved by AI"}{" "}
              · {active.time}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
