"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useAuth } from "@/lib/auth-context";

const formats = ["image/jpeg", "image/png", "image/webp", "video/mp4", "video/quicktime", "video/webm"];

type ReviewRpc = {
  rpc(name: "can_submit_review", args: {target: string}): PromiseLike<{data: boolean | null}>;
  rpc(name: "submit_review_media", args: {target: string; upload_id: string; caption: string; filename: string}): PromiseLike<{error: {message: string} | null}>;
};

export function UploadReview({ clientId, clientName }: { clientId: string; clientName: string }) {
  const { user } = useAuth();
  const db = getSupabaseBrowserClient();
  const [allowed, setAllowed] = useState(false);
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const uploadId = useRef("");
  const uploaded = useRef(false);
  const sending = useRef(false);
  useEffect(() => {
    let active = true;
    if (user && db) void (db as unknown as ReviewRpc).rpc("can_submit_review", { target: clientId }).then(({ data }) => {
      if (active) setAllowed(data === true);
    });
    return () => { active = false; };
  }, [clientId, db, user]);
  if (!allowed || !user || !db) return null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!file || !caption.trim() || !db || !user || sending.current) return;
    if (!formats.includes(file.type) || file.size === 0 || file.size > 50 * 1024 * 1024) {
      setMessage("Choose a supported photo or video up to 50 MB."); return;
    }
    sending.current = true;
    setBusy(true);
    try {
      if (!uploaded.current) {
        setMessage("Uploading media…");
        uploadId.current ||= crypto.randomUUID();
        const path = [clientId, user.id, uploadId.current].join("/");
        const { error } = await db.storage.from("approval-media").upload(path, file, {contentType: file.type});
        if (error && !/already exists|duplicate/i.test(error.message)) throw error;
        uploaded.current = true;
      }
      setMessage("Sending for approval…");
      const { error } = await (db as unknown as ReviewRpc).rpc("submit_review_media", {target: clientId, upload_id: uploadId.current, caption, filename: file.name});
      if (error) throw error;
      window.location.reload();
    } catch (error) {
      setMessage(error && typeof error === "object" && "message" in error ? String(error.message) : "Upload failed. Try again.");
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  return <div className="mt-4">
    <button type="button" aria-expanded={open} disabled={busy} className="rounded-full bg-white px-5 py-2 font-semibold text-black" onClick={() => setOpen(!open)}>{open ? "Close" : "New post"}</button>
    {open && <form onSubmit={submit} className="mt-3 grid gap-4 rounded-2xl bg-white p-5 text-black">
      <h2 className="text-lg font-semibold">Send a post to {clientName}</h2>
      <label>Photo or video · up to 50 MB<input required disabled={busy} className="mt-2 block w-full text-sm" type="file" accept={formats.join(",")} onChange={e => {setFile(e.target.files?.[0] ?? null); uploaded.current = false; uploadId.current = ""; setMessage("");}} /></label>
      <label>Caption<textarea required disabled={busy} maxLength={10000} value={caption} onChange={e => setCaption(e.target.value)} className="mt-2 block min-h-24 w-full rounded-lg border p-3" /></label>
      <button disabled={busy || !file || !caption.trim()} className="rounded-xl bg-black p-3 text-white disabled:opacity-50">Send for approval</button>
      {message && <p role="status">{message}</p>}
    </form>}
  </div>;
}
