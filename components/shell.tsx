import { useEffect, useState, type ReactNode } from "react";
import {
  Bell,
  ChevronRight,
  ChevronsUpDown,
  Menu,
  Moon,
  PanelLeft,
  Sun,
  X,
  CircleHelp,
} from "lucide-react";
import { navigation, product, type Navigate, type Page } from "@/lib/config";
import { Modal } from "./shared";
export function Shell({
  page,
  go,
  children,
  actions,
  dark,
  toggle,
  notifications,
}: {
  page: Page;
  go: Navigate;
  children: ReactNode;
  actions?: ReactNode;
  dark: boolean;
  toggle: () => void;
  notifications: ReactNode;
}) {
  const [mini, collapse] = useState(false),
    [open, drawer] = useState(false),
    [popup, set] = useState(""),
    [read, mark] = useState(false);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") drawer(false);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  function visit(p: Page) {
    go(p);
    drawer(false);
  }
  const compact = mini && !open;
  return (
    <div className="flex min-h-dvh">
      {open && (
        <button
          aria-label="Close menu"
          className="fixed inset-0 z-20 bg-foreground/30 lg:hidden"
          onClick={() => drawer(false)}
        />
      )}
      <aside
        className={`${open ? "flex" : "hidden"} fixed top-0 z-30 h-dvh shrink-0 flex-col overflow-auto border-r bg-muted lg:sticky lg:flex ${compact ? "w-[74px]" : "w-[240px]"}`}
      >
        <div
          className={`row h-17 shrink-0 ${compact ? "justify-center" : "px-6"}`}
        >
          <img src={product.logo} width={33} alt="" />
          {!compact && (
            <strong className="text-[21px] font-bold tracking-tight">
              {product.name}
            </strong>
          )}
          <button
            className="icon ml-auto lg:hidden"
            aria-label="Close navigation"
            onClick={() => drawer(false)}
          >
            <X />
          </button>
        </div>
        <nav className="px-3 py-6">
          {navigation.map(([name, Icon], i) => (
            <div key={name}>
              {(i === 0 || i === 4) && !compact && (
                <div
                  className={`mb-2 px-3 text-[11px] font-semibold uppercase tracking-[.1em] text-muted-foreground ${i ? "mt-8" : ""}`}
                >
                  {i ? "Manage" : "Workspace"}
                </div>
              )}
              <button
                className={`nav mb-1 w-full ${compact ? "justify-center" : ""}`}
                title={name}
                aria-label={name}
                aria-current={name === page ? "page" : undefined}
                onClick={() => visit(name)}
              >
                <Icon />
                {!compact && name}
              </button>
            </div>
          ))}
        </nav>
        <div className="mt-auto p-3">
          <button
            className="nav w-full"
            title="Demo guide"
            onClick={() => set("Demo guide")}
          >
            <CircleHelp />
            {!compact && "Demo guide"}
          </button>
        </div>
        <button
          title="Profile settings"
          className="row border-t p-5 text-left hover:bg-background"
          onClick={() => visit("Settings")}
        >
          <img className="avatar" alt="Alex Morgan" src="/12.jpg" />
          {!compact && (
            <>
              <div className="flex-1">
                <strong className="font-semibold">Alex Morgan</strong>
                <p className="text-xs">Workspace admin</p>
              </div>
              <ChevronsUpDown className="text-muted-foreground" />
            </>
          )}
        </button>
      </aside>
      <div inert={open} className="min-w-0 flex-1">
        <header className="between h-16 border-b px-3 sm:px-7">
          <div className="row">
            <button
              className="icon lg:hidden"
              aria-label="Open navigation"
              onClick={() => drawer(true)}
            >
              <Menu />
            </button>
            <button
              className="icon hidden lg:grid"
              aria-label="Toggle sidebar"
              onClick={() => collapse(!mini)}
            >
              <PanelLeft />
            </button>
            <span className="mx-2 hidden h-5 border-l sm:inline" />
            <button
              className="hidden text-muted-foreground sm:inline"
              onClick={() => visit("Overview")}
            >
              Workspace
            </button>
            <ChevronRight
              className="hidden text-muted-foreground sm:inline"
              style={{ width: 14 }}
            />
            <span className="font-medium">{page}</span>
          </div>
          <div className="row">
            <button
              className="icon"
              onClick={toggle}
              aria-label={dark ? "Light mode" : "Dark mode"}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <button
              aria-label="Notifications"
              className="icon relative"
              onClick={() => {
                set("Notifications");
                mark(true);
              }}
            >
              <Bell />
              {!read && (
                <span className="absolute right-2 top-1.5 size-2 rounded-full border border-background bg-primary" />
              )}
            </button>
          </div>
        </header>
        <main className="mx-auto max-w-[1550px] px-4 py-5 sm:p-7 xl:px-9">
          <div className="between mb-6 flex-wrap">
            <h1>{page}</h1>
            {actions}
          </div>
          {children}
        </main>
      </div>
      <Modal title={popup} close={() => set("")}>
        {popup === "Notifications" ? (
          notifications
        ) : (
          <p>
            This workspace uses fictional data. Try a question in AI Playground,
            upload a document or configure a demo connection. Nothing leaves
            this browser. Refresh to reset your changes.
          </p>
        )}
      </Modal>
    </div>
  );
}
