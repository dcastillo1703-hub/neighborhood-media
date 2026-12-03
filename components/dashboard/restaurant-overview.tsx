"use client";

import Link from "next/link";
import { useState } from "react";
import { useWeeklyMetrics } from "@/lib/repositories/use-weekly-metrics";
import { useApprovalsApi } from "@/lib/use-approvals-api";
import type { Client } from "@/types";

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const rule = "border-t border-[#d5dbd3]";

export function OverviewWelcome({ name }: { name: string }) {
  return <>
    <header className="relative -mx-5 -mt-7 isolate overflow-hidden rounded-t-xl bg-[#243250] px-5 pb-12 pt-6 text-white sm:-mx-9 sm:-mt-9 sm:px-9">
      <video aria-hidden="true" autoPlay muted loop playsInline className="absolute inset-0 -z-20 h-full w-full object-cover motion-reduce:hidden" src="/overview-gradient.mp4" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-black/55" />
      <p className="text-sm font-medium">{name}</p>
      <h1 className="mt-5 text-4xl font-semibold tracking-tight">Hey there!</h1>
      <p className="mt-1 text-sm">{new Intl.DateTimeFormat("en-US", {weekday: "long", month: "long", day: "numeric", timeZone: "America/New_York"}).format(new Date())}</p>
    </header>
    <section className="relative -mx-5 -mt-5 rounded-t-3xl bg-[#fafbf7] px-5 py-6 sm:-mx-9 sm:px-9">
      <p className="mb-3 text-xs font-medium text-[#526257]">Sample data</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border bg-white p-5"><h2 className="font-semibold">Today looks like</h2><p className="mt-3"><strong className="text-4xl">42</strong> covers so far</p></div>
        <div className="rounded-2xl border bg-white p-5"><h2 className="font-semibold">This week looks like</h2><p className="mt-3"><strong className="text-4xl">168</strong> of 250 covers</p><progress aria-label="Weekly cover goal" className="mt-3 h-2 w-full accent-[#287046]" value={168} max={250} /></div>
      </div>
    </section>
  </>;
}

export function RestaurantOverview({ client }: { client: Client }) {
  const reporting = useWeeklyMetrics(client.id);
  const queue = useApprovalsApi(client.id);
  const [periodId, setPeriodId] = useState("");
  const reports = reporting.metrics.filter(metric => metric.clientId === client.id);
  const chosen = reports.find(metric => metric.id === periodId) ?? reports[reports.length - 1];
  const pending = queue.approvals.filter(item => item.clientId === client.id && item.status === "Pending");
  const recent = reports.slice(-6);
  const max = Math.max(1, ...recent.map(row => row.covers));
  return <article className="mx-auto max-w-5xl rounded-xl bg-[#fafbf7] px-5 py-7 font-sans text-[#19271e] sm:px-9 sm:py-9">
    <OverviewWelcome name={client.name} />
    <div className="flex flex-wrap items-end justify-between gap-4 pb-4">
      <h2 className="text-lg font-semibold">Reporting period</h2>
      {chosen && <select aria-label="Reporting period" className="max-w-full rounded-md border bg-white px-3 py-2 text-sm" value={chosen.id} onChange={e => setPeriodId(e.target.value)}>{reports.map(row => <option key={row.id} value={row.id}>{row.weekLabel}</option>)}</select>}
    </div>
    <section className={rule + " grid grid-cols-2 items-end gap-5 py-7 sm:grid-cols-[2fr_1fr_1fr]"}>
      <div className="col-span-2 sm:col-span-1"><h2 className="text-sm font-medium">Covers</h2><strong className="mt-1 block text-6xl font-semibold tracking-tight tabular-nums sm:text-7xl">{chosen?.covers.toLocaleString() ?? "—"}</strong></div>
      <div><p className="text-sm">Net sales</p><strong className="text-2xl tabular-nums">{chosen?.netSales != null ? money.format(chosen.netSales) : "—"}</strong></div>
      <div><p className="text-sm">Spend per guest</p><strong className="text-2xl tabular-nums">{chosen?.netSales != null && chosen.covers > 0 ? money.format(chosen.netSales / chosen.covers) : "—"}</strong></div>
    </section>
    <section className={rule + " py-6"}><h2 className="mb-4 text-lg font-semibold">Covers by reporting period</h2>
      {reporting.error ? <p role="alert">Couldn’t load covers.</p> : !reporting.ready ? <p>Loading covers…</p> : recent.length ? <ul className="space-y-3">{recent.map(row => <li key={row.id} className="grid grid-cols-[minmax(5rem,1fr)_2fr_auto] items-center gap-3 text-sm"><span>{row.weekLabel}</span><span aria-hidden="true" className="h-2 rounded bg-[#e5ebe2]"><span className="block h-full rounded bg-[#23733e]" style={{width: (row.covers / max * 100) + "%"}}/></span><b>{row.covers.toLocaleString()}</b></li>)}</ul> : <p className="text-sm text-[#526257]">No sales report yet. <Link href="/weekly-performance" className="font-medium text-[#176333] underline">Import a Toast report</Link></p>}
    </section>
    <section className={rule + " py-6"}><h2 className="mb-3 text-lg font-semibold">Needs review</h2>
      {queue.error ? <p role="alert">Couldn’t load approvals.</p> : !queue.ready ? <p>Loading approvals…</p> : pending.length ? <div className="flex items-center justify-between gap-4"><div><p className="font-medium">{pending[0].summary}</p>{pending.length > 1 && <p className="text-sm">+{pending.length - 1} more pending</p>}</div><Link href="/approvals" className="rounded-lg bg-[#176333] px-5 py-3 text-sm font-semibold text-white">Review</Link></div> : <p className="text-sm">All caught up.</p>}
    </section>
  </article>;
}
