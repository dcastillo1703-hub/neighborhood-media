"use client";

import { UploadReview } from "@/components/approvals/upload-review";
import Link from "next/link";
import { Check, Image as ImageIcon, Pause, Play, X } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";

import { useAuth } from "@/lib/auth-context";
import { useActiveClient } from "@/lib/client-context";
import { useAssets } from "@/lib/repositories/use-assets";
import { usePosts } from "@/lib/repositories/use-posts";
import { useApprovalsApi } from "@/lib/use-approvals-api";
import type { ApprovalRequest, Asset, Post } from "@/types";

type ReviewStatus = "Approved" | "Changes Requested";

function getMediaUrl(value: string) {
  if (/^\/(?![/\\])/.test(value)) return value;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function MediaPreview({ asset }: { asset: Asset }) {
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const url = getMediaUrl(asset.url);
  const externalViewer = url && /^(?:https?:\/\/)(?:drive\.google\.com|docs\.google\.com|(?:www\.)?(?:instagram\.com|youtube\.com|tiktok\.com)|youtu\.be)\//i.test(url);

  const driveFile = url?.match(/^https:\/\/drive\.google\.com\/file\/d\/([\w-]+)(?:\/|$)/i);
  if (url && driveFile && asset.assetType !== "Menu") {
    const preview = new URL("https://drive.google.com/file/d/" + driveFile[1] + "/preview");
    const resourceKey = new URL(url).searchParams.get("resourcekey");
    if (resourceKey) preview.searchParams.set("resourcekey", resourceKey);
    return (
      <div className="flex h-full w-full flex-col">
        <iframe src={preview.href} title={asset.name} allowFullScreen className="min-h-0 w-full flex-1 border-0" />
        <a href={url} target="_blank" rel="noreferrer" className="bg-black/70 py-2 text-center text-sm underline">Open in Google Drive</a>
      </div>
    );
  }

  if (!url || failed || externalViewer || asset.assetType === "Menu") {
    return (
      <div className="grid h-full place-content-center gap-2 px-10 text-center text-[#f1d7c5]">
        <ImageIcon aria-hidden="true" className="mx-auto" />
        <p>Preview unavailable</p>
        {url && <a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-4">Open {asset.name}</a>}
      </div>
    );
  }

  if (asset.assetType === "Video") {
    return (
      <>
        <video ref={video} playsInline preload="metadata" src={url} aria-label={asset.name} onError={() => setFailed(true)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} className="pointer-events-none h-full w-full object-contain" />
        <button
          type="button"
          aria-label={playing ? "Pause video" : "Play video"}
          className="absolute bottom-4 right-4 rounded-full bg-black/75 p-3"
          onClick={() => {
            const element = video.current;
            if (!element) return;
            if (element.paused) void element.play().catch(() => setFailed(true));
            else element.pause();
          }}
        >
          {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
        </button>
      </>
    );
  }

  // Asset URLs belong to the workspace and can use arbitrary media hosts.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={asset.name} draggable={false} onError={() => setFailed(true)} className="h-full w-full object-contain" />;
}

function ReviewCard({ approval, post, media, onReview }: {
  approval: ApprovalRequest;
  post?: Post;
  media: Asset[];
  onReview: (status: ReviewStatus, note: string) => Promise<void>;
}) {
  const [index, setIndex] = useState(0);
  const [offset, setOffset] = useState(0);
  const [note, setNote] = useState("");
  const [editor, setEditor] = useState<"comment" | "changes" | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const savingRef = useRef(false);
  const gesture = useRef<{ id: number; x: number; y: number } | null>(null);
  const asset = media[index] ?? media[0];

  useEffect(() => {
    const element = dialog.current;
    if (editor && element && !element.open) element.showModal();
    if (!editor && element?.open) element.close();
  }, [editor]);

  async function review(status: ReviewStatus) {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError("");
    try {
      await onReview(status, note.trim());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn’t save the review. Try again.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function startSwipe(event: PointerEvent<HTMLElement>) {
    if (savingRef.current || editor || event.button !== 0 || !event.isPrimary || (event.target as Element).closest("button, a, video")) return;
    gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function endSwipe(event: PointerEvent<HTMLElement>) {
    const start = gesture.current;
    gesture.current = null;
    setOffset(0);
    if (!start || start.id !== event.pointerId) return;
    const horizontal = event.clientX - start.x;
    const vertical = event.clientY - start.y;
    if (Math.abs(horizontal) < 70 || Math.abs(horizontal) <= Math.abs(vertical)) return;
    if (horizontal > 0) void review("Approved");
    else setEditor("changes");
  }

  return (
    <div className="mx-auto w-full max-w-[420px]">
      <div className="relative mx-4 mt-3">
        <div aria-hidden="true" className="absolute inset-2 -translate-x-4 -rotate-6 rounded-[1.8rem] bg-[#78503e]" />
        <div aria-hidden="true" className="absolute inset-2 translate-x-4 rotate-6 rounded-[1.8rem] bg-[#966a4c]" />
        <article
          aria-label={approval.summary}
          className="relative touch-pan-y overflow-hidden rounded-[1.8rem] bg-[#3c2824] shadow-xl"
          style={{ transform: `translateX(${offset}px) rotate(${offset / 22}deg)` }}
          onPointerDown={startSwipe}
          onPointerMove={(event) => {
            const start = gesture.current;
            if (start?.id === event.pointerId) setOffset(event.clientX - start.x);
          }}
          onPointerUp={endSwipe}
          onPointerCancel={() => { gesture.current = null; setOffset(0); }}
          onLostPointerCapture={() => { gesture.current = null; setOffset(0); }}
        >
          <div className="relative aspect-[4/5] max-h-[52vh] bg-[#271a18]">
            {asset ? <MediaPreview key={asset.id} asset={asset} /> : (
              <div className="grid h-full place-content-center gap-2 px-8 text-center text-[#f1d7c5]">
                <ImageIcon aria-hidden="true" className="mx-auto" />
                <p>{post ? "No preview attached" : "Linked post unavailable"}</p>
              </div>
            )}
            {post && (
              <p className="pointer-events-none absolute left-4 top-4 rounded-full bg-black/75 px-3 py-1 text-sm">
                {post.platform}{post.format ? ` · ${post.format}` : ""}
              </p>
            )}
          </div>
          {media.length > 1 && (
            <div className="flex flex-wrap justify-center gap-1 border-b border-white/15 px-4 py-1" aria-label="Post media">
              {media.map((item, position) => (
                <button key={item.id} type="button" onClick={() => setIndex(position)} aria-pressed={index === position} aria-label={`View media ${position + 1} of ${media.length}`} className="min-h-11 min-w-11 rounded-full text-sm aria-pressed:bg-[#fff5ed] aria-pressed:text-[#2c1e1d]">
                  {position + 1}
                </button>
              ))}
            </div>
          )}
          <div className="space-y-2 p-4">
            <h2 className="text-lg font-semibold">{approval.summary}</h2>
            {post?.content && <p className="select-text whitespace-pre-wrap break-words text-[#f4dbcb]">{post.content}</p>}
            {approval.note && <p className="break-words text-sm text-[#e9c9b7]">{approval.note}</p>}
            <button disabled={saving} type="button" className="block min-h-11 text-sm font-semibold underline underline-offset-4" onClick={() => setEditor("comment")}>{note.trim() ? "Edit comment" : "Add a comment"}</button>
            {note.trim() && <p className="break-words text-sm text-[#e9c9b7]">{note}</p>}
          </div>
        </article>
      </div>
      <div className="mt-5 flex justify-center gap-6 text-center text-sm font-medium">
        <button disabled={saving} type="button" onClick={() => setEditor("changes")} className="flex min-w-28 flex-col items-center gap-2 disabled:opacity-60">
          <span className="rounded-full bg-[#b51f25] p-4"><X aria-hidden="true" size={28} /></span>Request changes
        </button>
        <button disabled={saving} type="button" onClick={() => void review("Approved")} className="flex min-w-28 flex-col items-center gap-2 disabled:opacity-60">
          <span className="rounded-full bg-[#167b3b] p-4"><Check aria-hidden="true" size={28} /></span>Approve
        </button>
      </div>
      {saving && <p role="status" className="mt-3 text-center text-sm">Saving review…</p>}
      {error && !editor && <p role="alert" className="mt-3 rounded-xl bg-[#81252b] p-3">{error}</p>}

      <dialog ref={dialog} className="w-[calc(100%_-_2rem)] max-w-md rounded-3xl bg-[#382624] p-5 text-[#fff5ed] backdrop:bg-black/65" aria-labelledby="approval-comment-title" onCancel={(event) => { event.preventDefault(); if (!saving) setEditor(null); }}>
        <form onSubmit={(event) => { event.preventDefault(); if (editor === "changes") void review("Changes Requested"); else setEditor(null); }}>
          <h2 id="approval-comment-title" className="text-xl font-semibold">{editor === "changes" ? "What should change?" : "Add a comment"}</h2>
          <textarea autoFocus aria-label="Comment" maxLength={1000} rows={3} placeholder="Optional note" value={note} onChange={(event) => setNote(event.target.value)} className="mt-3 w-full rounded-xl border border-white/25 bg-black/20 p-3 text-base" />
          {error && <p role="alert" className="mt-2 text-sm">{error}</p>}
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <button disabled={saving} type="button" className="rounded-full px-4 py-2" onClick={() => setEditor(null)}>Back</button>
            <button disabled={saving} type="submit" className="rounded-full bg-[#fff5ed] px-4 py-2 font-medium text-[#2c1e1d] disabled:opacity-60">
              {saving ? "Saving…" : editor === "changes" ? "Send for changes" : "Done"}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

function ApprovalQueue({ clientId, clientName }: { clientId: string; clientName: string }) {
  const { profile } = useAuth();
  const queue = useApprovalsApi(clientId);
  const posts = usePosts(clientId);
  const assets = useAssets(clientId);
  const [view, setView] = useState<"review" | "history">("review");

  const pending = queue.approvals.filter((approval) => approval.status === "Pending");
  const reviewed = queue.approvals.filter((approval) => approval.status !== "Pending");
  const current = pending[0];
  const post = current && posts.posts.find((item) => item.id === current.entityId);
  const assetsById = new Map(assets.assets.map((asset) => [asset.id, asset]));
  const media = (post?.assetIds ?? []).flatMap((id) => {
    const asset = assetsById.get(id);
    return asset ? [asset] : [];
  });
  const loading = !queue.ready || !posts.ready || !assets.ready;
  const error = queue.error ?? posts.error;

  return (
    <section id="approval-queue" className="overflow-hidden rounded-3xl bg-[#2c1e1d] px-4 py-6 text-[#fff5ed] sm:px-8 sm:py-8">
      <div className="mx-auto max-w-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-[#e9c9b7]">{clientName}</p>
          <nav aria-label="Approvals" className="flex gap-1 rounded-full bg-white/10 p-1 text-sm">
            <button type="button" aria-pressed={view === "review"} onClick={() => setView("review")} className="min-h-11 rounded-full px-4 aria-pressed:bg-[#fff5ed] aria-pressed:text-[#2c1e1d]">Review</button>
            <button type="button" aria-pressed={view === "history"} onClick={() => setView("history")} className="min-h-11 rounded-full px-4 aria-pressed:bg-[#fff5ed] aria-pressed:text-[#2c1e1d]">History</button>
          </nav>
        </div>

        <UploadReview clientId={clientId} clientName={clientName} />
        <header className="mb-6 mt-5 text-center">
          <h1 className="text-3xl font-semibold tracking-tight">{view === "review" ? "Content approvals" : "Review history"}</h1>
          {view === "review" && !loading && !error && <p className="mt-1 text-sm text-[#e9c9b7]" aria-live="polite">{pending.length} left to review</p>}
        </header>

        {loading && <p role="status" className="text-center text-sm">Loading approvals…</p>}
        {!loading && error && <p role="alert" className="rounded-xl bg-[#81252b] p-4">{error}</p>}
        {!loading && !error && view === "review" && (
          current ? (
            <>
              {assets.error && <p role="status" className="mb-4 text-center text-sm text-[#f4dbcb]">Couldn’t load media previews.</p>}
              <ReviewCard key={current.id} approval={current} post={post} media={media} onReview={async (status, note) => {
                await queue.reviewApproval(current.id, {
                  status,
                  note,
                  approverName: profile?.fullName ?? profile?.email ?? "Workspace operator",
                  approverUserId: profile?.id
                });
              }} />
            </>
          ) : (
            <div className="rounded-2xl bg-white/10 p-6 text-center">
              <h2 className="text-xl font-semibold">{reviewed.length ? "You’re all caught up" : "No posts waiting for approval"}</h2>
              {reviewed.length > 0 && <button type="button" onClick={() => setView("history")} className="mt-3 min-h-11 text-sm underline underline-offset-4">View review history</button>}
            </div>
          )
        )}
        {!loading && !error && view === "history" && (
          reviewed.length ? (
            <ul className="space-y-3">
              {reviewed.map((approval) => (
                <li key={approval.id} className="rounded-2xl bg-white/10 p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="font-semibold">{approval.summary}</h2>
                    <span className="text-sm text-[#f4dbcb]">{approval.status}</span>
                  </div>
                  {approval.approverName && <p className="mt-1 text-sm text-[#e9c9b7]">{approval.approverName}</p>}
                  {approval.note && <p className="mt-2 whitespace-pre-wrap break-words">{approval.note}</p>}
                </li>
              ))}
            </ul>
          ) : <p className="rounded-2xl bg-white/10 p-6 text-center">No reviews yet.</p>
        )}
        <p id="open-tasks" className="mt-7 text-center">
          <Link href="/operations#task-board" className="text-sm text-[#e9c9b7] underline underline-offset-4">Open task board</Link>
        </p>
      </div>
    </section>
  );
}

export default function ApprovalsPage() {
  const { activeClient } = useActiveClient();
  return <ApprovalQueue key={activeClient.id} clientId={activeClient.id} clientName={activeClient.name} />;
}
