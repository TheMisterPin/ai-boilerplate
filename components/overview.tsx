import { useState } from "react";
import {
  MessagesSquare,
  CircleCheck,
  Timer,
  Clock3,
  ArrowUpRight,
  ArrowDownRight,
  ArrowRight,
  Bot,
  BookOpen,
  ChevronRight,
  ChevronDown,
  CalendarDays,
  Sparkles,
} from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "./ui/chart";
import { Button } from "./ui/button";
import { Status, Table } from "./shared";
import {
  conversations,
  volumes,
  type DocumentRecord,
  type Preferences,
} from "@/lib/demo";
import type { Navigate } from "@/lib/config";
export function Range({
  days,
  set,
  go,
}: {
  days: number;
  set: (n: number) => void;
  go: Navigate;
}) {
  return (
    <div className="row">
      <label className="row relative h-[38px] rounded-lg border px-3 shadow-xs">
        <CalendarDays />
        Last {days} days
        <ChevronDown style={{ width: 14 }} />
        <select
          aria-label="Date range"
          className="absolute inset-0 h-full opacity-0"
          value={days}
          onChange={(e) => set(+e.target.value)}
        >
          {[7, 14, 30].map((n) => (
            <option value={n} key={n}>
              Last {n} days
            </option>
          ))}
        </select>
      </label>
      <Button aria-label="Open playground" onClick={() => go("AI Playground")}>
        <Sparkles />
        <span className="hidden sm:inline">Open playground</span>
      </Button>
    </div>
  );
}
function Fade({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="var(--color-total)" stopOpacity={0.22} />
        <stop
          offset="100%"
          stopColor="var(--color-total)"
          stopOpacity={0.015}
        />
      </linearGradient>
    </defs>
  );
}
function Metric({
  index,
  value,
  delta,
}: {
  index: number;
  value: string;
  delta: string;
}) {
  const Icon = [MessagesSquare, CircleCheck, Timer, Clock3][index],
    Trend = index === 2 ? ArrowDownRight : ArrowUpRight,
    color = ["var(--chart-1)", "var(--green)", "var(--violet)", "var(--warm)"][
      index
    ];
  const values = [
    [2, 4, 3, 6, 7, 5, 6, 10, 8, 9, 13, 12, 16],
    [2, 3, 6, 5, 4, 7, 6, 8, 11, 9, 10, 13, 14],
    [13, 11, 12, 8, 10, 7, 9, 5, 6, 4, 6, 3, 2],
    [2, 4, 3, 5, 8, 6, 7, 10, 12, 9, 11, 13, 16],
  ][index];
  return (
    <section className="panel relative p-3 sm:p-5">
      <div className="row text-[13px] font-medium text-muted-foreground sm:text-sm">
        <span className="tile shrink-0 max-sm:hidden" style={{ color }}>
          <Icon />
        </span>
        {
          [
            "Total conversations",
            "AI resolution rate",
            "Avg. response time",
            "Est. hours saved",
          ][index]
        }
      </div>
      <div className="between mt-3">
        <strong className="text-[26px] font-semibold tracking-[-.045em] sm:text-[31px]">
          {value}
        </strong>
        <ChartContainer
          className="h-8 w-[36%] sm:h-10 sm:w-[39%] max-w-28 max-[365px]:hidden"
          config={{ total: { color } }}
        >
          <AreaChart
            data={values.map((total) => ({ total }))}
            margin={{ left: 1, right: 1, top: 2, bottom: 0 }}
          >
            <Fade id={"spark" + index} />
            <Area
              type="monotone"
              dataKey="total"
              stroke="var(--color-total)"
              fill={`url(#spark${index})`}
              strokeWidth={2}
              isAnimationActive={false}
            />
          </AreaChart>
        </ChartContainer>
      </div>
      <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
        <span className="flex items-center rounded-md bg-success/10 px-1.5 py-0.5 font-medium text-success">
          <Trend style={{ width: 14, height: 14 }} />
          {delta}
        </span>
        vs last period
      </div>
    </section>
  );
}
function Volume({ days }: { days: number }) {
  const [weekly, set] = useState(false);
  const raw = volumes.slice(-days),
    step = weekly ? 7 : 1;
  const data = Array.from({ length: Math.ceil(days / step) }, (_, i) => {
    const start = i * step;
    return {
      date: new Date(2026, 11, 13 - days + start).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      total: raw.slice(start, start + step).reduce((a, b) => a + b, 0),
      previous: raw
        .slice(start, start + step)
        .reduce(
          (a, b, j) =>
            a + Math.round(b * (0.875 + 0.147 * Math.cos((start + j) * 1.4))),
          0,
        ),
    };
  });
  return (
    <section className="panel p-4 sm:p-5">
      <div className="between">
        <h2>Conversation volume</h2>
        <label className="row relative rounded-lg border px-3 py-1.5 text-[13px]">
          {weekly ? "Weekly" : "Daily"}
          <ChevronDown style={{ width: 14 }} />
          <select
            aria-label="Chart interval"
            className="absolute inset-0 h-full opacity-0"
            value={weekly ? "Weekly" : "Daily"}
            onChange={(e) => set(e.target.value === "Weekly")}
          >
            <option>Daily</option>
            <option>Weekly</option>
          </select>
        </label>
      </div>
      <div className="mt-3 flex gap-5 text-[13px] text-muted-foreground">
        <span className="row">
          <i className="w-5 border-t-[3px] border-primary" />
          Current period
        </span>
        <span className="row">
          <i className="w-5 border-t-2 border-dashed border-(--chart-2)" />
          Previous period
        </span>
      </div>
      <ChartContainer
        className="mt-5 h-[228px] w-full aspect-auto"
        config={{
          total: { label: "Current period", color: "var(--chart-1)" },
          previous: { label: "Previous period", color: "var(--chart-2)" },
        }}
      >
        <AreaChart
          data={data}
          margin={{ top: 9, left: 0, right: 12, bottom: 0 }}
        >
          <Fade id="volume" />
          <CartesianGrid
            vertical={false}
            strokeDasharray="4 4"
            stroke="var(--line)"
          />
          <XAxis
            dataKey="date"
            tickLine={false}
            axisLine={false}
            minTickGap={22}
            tickMargin={10}
            interval="preserveStartEnd"
          />
          <YAxis
            width={39}
            tickMargin={9}
            tickLine={false}
            axisLine={false}
            domain={[0, weekly ? "auto" : 800]}
          />
          <ChartTooltip content={<ChartTooltipContent />} />
          <Area
            type="monotone"
            dataKey="previous"
            stroke="var(--color-previous)"
            strokeWidth={2}
            strokeDasharray="5 5"
            fill="none"
            isAnimationActive={false}
            dot={data.length === 1}
          />
          <Area
            type="monotone"
            dataKey="total"
            stroke="var(--color-total)"
            strokeWidth={2.7}
            fill="url(#volume)"
            isAnimationActive={false}
            dot={data.length === 1}
          />
        </AreaChart>
      </ChartContainer>
    </section>
  );
}
export function Overview({
  go,
  days,
  docs,
  prefs,
}: {
  go: Navigate;
  days: number;
  docs: DocumentRecord[];
  prefs: Preferences;
}) {
  const indexed = docs.filter((d) => d.status === "Indexed").length,
    rate = days === 30 ? 86.4 : days === 14 ? 88.1 : 89.2,
    total = volumes.slice(-days).reduce((a, b) => a + b, 0);
  return (
    <div className="grid gap-5">
      <p className="text-sm text-muted-foreground">
        Overview metrics are <strong className="font-medium text-foreground">mock demo analytics</strong> for
        portfolio presentation — not live production telemetry.
      </p>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 min-[1150px]:grid-cols-4">
        {[
          total.toLocaleString("en-US"),
          rate + "%",
          days === 30 ? "1.8s" : days === 14 ? "1.6s" : "1.4s",
          Math.round((total * rate) / 2400) + "h",
        ].map((v, i) => (
          <Metric
            key={i}
            index={i}
            value={v}
            delta={
              [
                (
                  (100 * total) /
                    volumes
                      .slice(-days)
                      .reduce(
                        (a, b, j) =>
                          a +
                          Math.round(b * (0.875 + 0.147 * Math.cos(j * 1.4))),
                        0,
                      ) -
                  100
                ).toFixed(1) + "%",
                "5.2%",
                "18.2%",
                "14.6%",
              ][i]
            }
          />
        ))}
      </div>
      <div className="grid gap-5 min-[1150px]:grid-cols-[minmax(0,2.15fr)_minmax(310px,1fr)]">
        <Volume key={days} days={days} />
        <div className="grid gap-4 sm:grid-cols-2 min-[1150px]:grid-cols-1">
          <section className="panel flex flex-col justify-between p-5">
            <div className="between">
              <h2 className="row">
                <Bot className="text-primary" />
                AI assistant
              </h2>
              <span className="pill text-success">Active</span>
            </div>
            <div className="between mt-4">
              <p>Provider</p>
              {prefs.provider}
            </div>
            <div className="between mt-2">
              <p>Model</p>
              {prefs.model}
            </div>
            <button className="link mt-4" onClick={() => go("Settings")}>
              Manage assistant <ArrowRight style={{ width: 15 }} />
            </button>
          </section>
          <section className="panel flex flex-col justify-between p-5">
            <div className="between">
              <h2 className="row">
                <BookOpen className="text-primary" />
                Knowledge base
              </h2>
              <button
                className="icon"
                aria-label="Manage documents"
                onClick={() => go("Knowledge Base")}
              >
                <ChevronRight />
              </button>
            </div>
            <div className="between mt-3">
              <p>Documents indexed</p>
              <b className="font-medium">
                {indexed} / {docs.length}
              </b>
            </div>
            <div className="my-3 h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-primary"
                style={{ width: `${(indexed / (docs.length || 1)) * 100}%` }}
              />
            </div>
            <small>
              {!prefs.knowledge
                ? "Disabled in playground"
                : !docs.length
                  ? "No documents"
                  : indexed === docs.length
                    ? "All documents up to date"
                    : "Indexing in progress or needs review"}
            </small>
          </section>
        </div>
      </div>
      <section className="panel">
        <div className="between px-5 py-4">
          <h2>Recent conversations</h2>
          <button className="link" onClick={() => go("Conversations")}>
            View all <ArrowRight style={{ width: 16 }} />
          </button>
        </div>
        <Table columns={["Customer", "Message", "Status", "Last activity", ""]}>
          {conversations.slice(0, 5).map((c) => (
            <tr
              className="cursor-pointer"
              key={c.id}
              onClick={() => go("Conversations", c.id)}
            >
              <td>
                <button className="row font-medium">
                  <img className="avatar" alt="" src={`/${c.id}.jpg`} />
                  {c.name}
                </button>
              </td>
              <td className="text-muted-foreground">{c.topic}</td>
              <td>
                <Status escalated={c.escalated} />
              </td>
              <td className="text-muted-foreground">{c.time}</td>
              <td>
                <ChevronRight className="text-muted-foreground" />
              </td>
            </tr>
          ))}
        </Table>
      </section>
    </div>
  );
}
