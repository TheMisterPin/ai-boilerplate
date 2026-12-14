"use client";
import { useState, useEffect } from "react";
import { Plus } from "lucide-react";
import { Shell } from "@/components/shell";
import { Overview, Range } from "@/components/overview";
import { Settings } from "@/components/preferences";
import { Playground } from "@/components/playground";
import { Library } from "@/components/library";
import { Inbox } from "@/components/inbox";
import { Integrations } from "@/components/integrations";
import { Button } from "@/components/ui/button";
import { navigation, type Navigate, type Page } from "@/lib/config";
import { defaults, documents, integrations } from "@/lib/demo";

export default function Workspace() {
  const [page, visit] = useState<Page>("Overview"),
    [id, choose] = useState<number>(),
    [days, range] = useState(30),
    [dark, theme] = useState(false),
    [docs, update] = useState(documents),
    [prefs, set] = useState(defaults),
    [items, save] = useState(integrations),
    [session, restart] = useState(0);

  function toggle() {
    theme(!dark);
    document.documentElement.classList.toggle("dark", !dark);
  }

  useEffect(() => {
    function sync() {
      const [name, index] = location.hash.slice(1).split("/");
      visit(
        navigation.find(([p]) => encodeURIComponent(p) === name)?.[0] ||
          "Overview",
      );
      choose(Number(index) || undefined);
      window.scrollTo(0, 0);
    }
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const go: Navigate = (p, i) => {
    location.hash = encodeURIComponent(p) + (i ? "/" + i : "");
    visit(p);
    choose(i);
  };

  return (
    <Shell
      dark={dark}
      toggle={toggle}
      page={page}
      go={go}
      notifications={
        <>
          <p>Emily Chen’s address change was escalated to human support.</p>
          <p>
            {docs.filter((d) => d.status === "Indexed").length} documents are
            indexed.
          </p>
        </>
      }
      actions={
        page === "Overview" ? (
          <Range days={days} set={range} go={go} />
        ) : page === "AI Playground" ? (
          <Button onClick={() => restart((n) => n + 1)}>
            <Plus />
            New conversation
          </Button>
        ) : page === "Settings" ? (
          <small>Assistant settings apply to live playground requests</small>
        ) : null
      }
    >
      {page === "Overview" && (
        <Overview go={go} days={days} prefs={prefs} docs={docs} />
      )}
      {page === "Settings" && (
        <Settings prefs={prefs} set={set} dark={dark} toggle={toggle} />
      )}
      {page === "AI Playground" && (
        <Playground
          key={session}
          prefs={prefs}
          set={set}
          docs={docs}
          empty={session > 0}
        />
      )}
      {page === "Knowledge Base" && <Library docs={docs} set={update} />}
      {page === "Conversations" && <Inbox key={id} id={id} />}
      {page === "Integrations" && <Integrations items={items} save={save} />}
    </Shell>
  );
}
