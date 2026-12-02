"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Check, Pause, Play, X } from "lucide-react";

const photo = "/approval-demo/photo.jpg";
const posts = [
  {
    id: "photo",
    title: "From the kitchen",
    type: "Photo",
    caption: "A closer look at what’s coming out of the kitchen this week."
  },
  {
    id: "reel",
    title: "A few seconds at the table",
    type: "Reel",
    caption: "A few seconds at the table. Save this for your next dinner out."
  }
] as const;

type Decision = { status: "Approved" | "Changes requested"; note: string };
type Decisions = Partial<Record<(typeof posts)[number]["id"], Decision>>;

const storageKey = "neighborhood-media.approval-demo.v1";

export default function ApprovalDemoPage() {
  const [decisions, setDecisions] = useState<Decisions | null>(null);
  const [view, setView] = useState<"review" | "dashboard">("review");
  const [editor, setEditor] = useState<"comment" | "changes" | null>(null);
  const [note, setNote] = useState("");
  const [offset, setOffset] = useState(0);
  const [playing, setPlaying] = useState(false);
  const reel = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState("");
  const gesture = useRef<{ pointerId: number; startX: number; startY: number } | null>(null);
  const pending = posts.filter((post) => !decisions?.[post.id]);
  const current = pending[0];

  useEffect(() => {
    try {
      setDecisions(JSON.parse(localStorage.getItem(storageKey) ?? "{}") ?? {});
    } catch {
      setDecisions({});
    }
  }, []);

  function save(next: Decisions) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setDecisions(next);
      setError("");
      return true;
    } catch {
      setError("The browser couldn’t save your review. Check browser storage and try again.");
      return false;
    }
  }

  function decide(status: Decision["status"]) {
    if (!current || !decisions || !save({ ...decisions, [current.id]: { status, note: note.trim() } })) return;
    setNote("");
    setPlaying(false);
    setEditor(null);
  }

  function startSwipe(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0 || !event.isPrimary || editor || (event.target as HTMLElement).closest("button")) return;
    gesture.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveSwipe(event: PointerEvent<HTMLElement>) {
    if (gesture.current?.pointerId !== event.pointerId) return;
    setOffset(event.clientX - gesture.current.startX);
  }

  function endSwipe(event: PointerEvent<HTMLElement>) {
    if (gesture.current?.pointerId !== event.pointerId) return;
    const horizontal = event.clientX - gesture.current.startX;
    const vertical = event.clientY - gesture.current.startY;
    gesture.current = null;
    setOffset(0);
    if (Math.abs(horizontal) < 70 || Math.abs(horizontal) <= Math.abs(vertical)) return;
    if (horizontal > 0) decide("Approved");
    else setEditor("changes");
  }

  return (
    <div className="min-h-screen bg-[#2c1e1d] text-[#fff5ed]">
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-5 pb-10 pt-6 sm:px-9">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/demo" className="text-sm font-medium text-[#e9c9b7] hover:text-white">Neighborhood Media OS</Link>
          <nav aria-label="Approval demo" className="flex gap-1 rounded-full bg-white/10 p-1 text-sm">
            <button type="button" aria-pressed={view === "review"} onClick={() => setView("review")} className="rounded-full px-3 py-2 aria-pressed:bg-[#fff5ed] aria-pressed:text-[#2c1e1d]">Review</button>
            <button type="button" aria-pressed={view === "dashboard"} onClick={() => setView("dashboard")} className="rounded-full px-3 py-2 aria-pressed:bg-[#fff5ed] aria-pressed:text-[#2c1e1d]">Dashboard</button>
          </nav>
        </header>

        {error && <p role="alert" className="rounded-xl bg-red-900 px-4 py-3">{error}</p>}
        {view === "review" ? (
          <>
            <div className="text-center">
              <h1 className="text-3xl font-semibold tracking-tight">Content approvals</h1>
              <p aria-live="polite" className="mt-1 text-sm text-[#e9c9b7]">
                {decisions ? `${pending.length} left to review` : "Loading demo reviews…"}
              </p>
            </div>
            {decisions && current && (
              <div className="mx-auto w-full max-w-[390px]">
                <div className="relative mx-4">
                  {pending.length > 1 && <div aria-hidden="true" className="absolute inset-1 translate-x-3 rotate-[7deg] rounded-[2rem] bg-[#9c5429] bg-cover bg-center" style={{ backgroundImage: `linear-gradient(#2c1e1d33,#2c1e1d55), url(${photo})` }} />}
                  <article
                    key={current.id}
                    aria-label={current.title}
                    className="relative touch-pan-y select-none overflow-hidden rounded-[2rem] bg-[#3c2622] shadow-2xl"
                    style={{ transform: `translateX(${offset}px) rotate(${offset / 22}deg)` }}
                    onPointerDown={startSwipe}
                    onPointerMove={moveSwipe}
                    onPointerUp={endSwipe}
                    onPointerCancel={() => { gesture.current = null; setOffset(0); }}
                  >
                    <div className="relative aspect-[4/5]">
                      {current.type === "Reel" ? (
                        <>
                          <video ref={reel} aria-label="Sample reel" playsInline preload="metadata" poster={photo} src="/approval-demo/reel.mp4" className="pointer-events-none h-full w-full object-cover" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
                          <button
                            type="button"
                            aria-label={playing ? "Pause reel" : "Play reel"}
                            className="absolute bottom-4 right-4 rounded-full bg-black/75 p-3"
                            onClick={() => {
                              const video = reel.current;
                              if (!video) return;
                              if (video.paused) void video.play().catch(() => setError("The sample reel couldn’t play."));
                              else video.pause();
                            }}
                          >
                            {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
                          </button>
                        </>
                      ) : (
                        <div role="img" aria-label="A plated dish on a wooden table" className="h-full bg-cover bg-center" style={{ backgroundImage: `url(${photo})` }} />
                      )}
                      <span className="absolute left-4 top-4 rounded-full bg-black/65 px-3 py-1 text-sm">{current.type}</span>
                    </div>
                    <div className="space-y-2 p-4">
                      <h2 className="text-lg font-semibold">{current.title}</h2>
                      <p className="text-sm text-[#f4dbcb]">{current.caption}</p>
                      <button type="button" className="block min-h-11 text-sm font-semibold underline underline-offset-4" onClick={() => setEditor("comment")}>{note ? "Edit comment" : "Add a comment"}</button>
                      {note && <p className="break-words text-sm text-[#e9c9b7]">{note}</p>}
                    </div>
                  </article>
                </div>
                <div className="mt-5 flex justify-center gap-7 text-center text-sm">
                  <button type="button" onClick={() => setEditor("changes")} className="flex min-w-28 flex-col items-center gap-2">
                    <span className="rounded-full bg-[#b51f25] p-4"><X aria-hidden="true" size={30} /></span>Request changes
                  </button>
                  <button type="button" onClick={() => decide("Approved")} className="flex min-w-28 flex-col items-center gap-2">
                    <span className="rounded-full bg-[#167b3b] p-4"><Check aria-hidden="true" size={30} /></span>Approve
                  </button>
                </div>
              </div>
            )}
            {decisions && !current && (
              <div className="rounded-3xl bg-white/10 p-8 text-center">
                <p className="text-xl font-semibold">All posts reviewed</p>
                <button type="button" onClick={() => setView("dashboard")} className="mt-4 rounded-full bg-[#fff5ed] px-4 py-2 font-medium text-[#2c1e1d]">View review results</button>
              </div>
            )}
          </>
        ) : (
          <>
            <h1 className="text-3xl font-semibold tracking-tight">Review results</h1>
            <ul className="space-y-3">
              {posts.map((post) => (
                <li key={post.id} className="rounded-2xl bg-white/10 p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="font-semibold">{post.title}</h2>
                    <span className="text-sm text-[#f4dbcb]">{decisions?.[post.id]?.status ?? "Pending"}</span>
                  </div>
                  {decisions?.[post.id]?.note && <p className="mt-2 break-words">{decisions[post.id]?.note}</p>}
                </li>
              ))}
            </ul>
            <section className="rounded-2xl bg-white/10 p-5" aria-labelledby="growth-heading">
              <p className="text-sm text-[#f4dbcb]">Sample data</p>
              <h2 id="growth-heading" className="mt-1 text-xl font-semibold">Dine-in guest growth</h2>
              <p className="mt-2"><strong>1,020 guests</strong> against a comparable baseline of 1,000</p>
              <p className="mt-1 text-[#f4dbcb]">20 more guests, up 2%</p>
              <dl className="mt-4 grid grid-cols-3 gap-2">
                {[1, 2, 3].map((percent) => (
                  <div key={percent} className="rounded-xl bg-black/20 p-2 sm:p-3">
                    <dt className="font-semibold">+{percent}%</dt>
                    <dd className="text-sm text-[#f4dbcb]">+{percent * 10} guests</dd>
                  </div>
                ))}
              </dl>
            </section>
            {decisions && Object.keys(decisions).length > 0 && (
              <button type="button" className="self-start py-2 text-sm text-[#f4dbcb] underline" onClick={() => { if (save({})) { setNote(""); setEditor(null); setView("review"); } }}>Reset demo reviews</button>
            )}
          </>
        )}

        {editor && (
          <div className="fixed inset-0 z-30 grid place-items-end bg-black/60 p-4 sm:place-items-center">
            <form
              role="dialog"
              aria-modal="true"
              aria-labelledby="comment-heading"
              className="w-full max-w-md rounded-3xl bg-[#382624] p-5"
              onKeyDown={(event) => { if (event.key === "Escape") setEditor(null); }}
              onSubmit={(event) => { event.preventDefault(); if (editor === "changes") decide("Changes requested"); else setEditor(null); }}
            >
              <h2 id="comment-heading" className="text-xl font-semibold">{editor === "changes" ? "What should change?" : "Add a comment"}</h2>
              <textarea autoFocus aria-label="Comment" maxLength={1000} rows={3} placeholder="Optional note" value={note} onChange={(event) => setNote(event.target.value)} className="mt-3 w-full rounded-xl border border-white/25 bg-black/20 p-3 text-base" />
              {error && <p role="alert" className="mt-2 text-sm">{error}</p>}
              <div className="mt-3 flex flex-wrap justify-end gap-2">
                <button type="button" className="rounded-full px-4 py-2" onClick={() => setEditor(null)}>Back</button>
                <button type="submit" className="rounded-full bg-[#fff5ed] px-4 py-2 font-medium text-[#2c1e1d]">{editor === "changes" ? "Send for changes" : "Done"}</button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
