"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Client } from "@/types";

export function RestaurantPicker({ clients, onSelect, onSave }: {
  clients: Client[]; onSelect: (id: string) => void; onSave: (client: Client) => void;
}) {
  const { isAdmin } = useAuth();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [archived, setArchived] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(client: Client, creating: boolean) {
    setBusy(true);
    setError("");
    try {
      const db = getSupabaseBrowserClient();
      if (!db) throw new Error("Sign in to save restaurants.");
      // Match the client-table adapter used by the workspace services.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const table = (db as any).from("clients");
      const result = creating ? await table.insert({ id: client.id, workspace_id: "ws-neighborhood", name: client.name, segment: client.segment, location: client.location, status: client.status }).select("id").single()
        : await table.update({status: client.status}).eq("workspace_id","ws-neighborhood").eq("id",client.id).select("id").single();
      if (result.error) throw result.error;
      onSave(client);
      return true;
    } catch {
      setError("Couldn’t save this restaurant. Check your access and try again.");
      return false;
    } finally { setBusy(false); }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    if (!name) { setError("Enter a restaurant name."); return; }
    const client: Client = { id: crypto.randomUUID(), workspaceId: "ws-neighborhood", name, location: String(data.get("location") ?? "").trim(), segment: "Restaurant", status: "Active" };
    if (await save(client,true)) {
      if (data.get("toast")) router.push("/weekly-performance");
      onSelect(client.id);
    }
  }
  return <main className="mx-auto max-w-xl space-y-6 px-5 py-12">
    <h1 className="font-display text-4xl">{adding ? "Add restaurant" : "Restaurants"}</h1>
    {error && <p role="alert">{error}</p>}
    {adding ? <form onSubmit={submit} className="space-y-5">
      <label className="block">Restaurant name<Input name="name" required autoFocus maxLength={160}/></label>
      <label className="block">Location<Input name="location" placeholder="Neighborhood or city" maxLength={240}/></label>
      <label className="flex items-center gap-2"><input type="checkbox" name="toast"/> Import a Toast sales report after setup</label>
      <p className="text-sm text-muted-foreground">Read-only report import. You can also add a report later.</p>
      <div className="flex gap-3"><Button disabled={busy}>Save restaurant</Button><Button type="button" variant="outline" disabled={busy} onClick={() => setAdding(false)}>Cancel</Button></div>
    </form> : <>
      {isAdmin && <div className="flex gap-3"><Button onClick={() => { setError(""); setAdding(true); }}>Add restaurant</Button><Button variant="outline" onClick={() => setArchived(!archived)}>{archived ? "Active restaurants" : "Archived restaurants"}</Button></div>}
      {clients.filter(c => (c.status === "Archived") === archived).map(c => <div key={c.id} className="flex items-center justify-between gap-4 rounded-xl border p-4">
        <div>{archived ? c.name : <button className="font-semibold underline" onClick={() => onSelect(c.id)}>{c.name}</button>}<p className="text-sm text-muted-foreground">{c.location}</p></div>
        {isAdmin && <Button variant="outline" disabled={busy} onClick={() => void save({...c,status: archived ? "Active" : "Archived"},false)}>{archived ? "Restore" : "Archive"}</Button>}
      </div>)}
      {!clients.some(c => (c.status === "Archived") === archived) && <p>{archived ? "No archived restaurants." : "No active restaurants."}</p>}
    </>}
  </main>
}
