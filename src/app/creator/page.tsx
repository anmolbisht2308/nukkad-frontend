"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/Auth";
import { api, type Theme } from "@/lib/api";
import type { Creator } from "@/lib/social";
import { toast } from "@/components/ui/Toast";
import { BizAvatar, EmptyState, PageHeader } from "@/components/ui/Primitives";

type Campaign = {
  _id: string;
  brief: string;
  budget: number;
  status: "requested" | "accepted" | "declined" | "posted" | "completed";
  postUrl?: string;
  business: { slug: string; name: string; emoji: string; theme: Theme; area: string };
  deal?: { title: string; claimedCount: number; redeemedCount: number; limit: number };
};

const statusBadge: Record<Campaign["status"], string> = {
  requested: "badge-warning",
  accepted: "badge-info",
  declined: "badge",
  posted: "badge-accent",
  completed: "badge-success",
};

const statusText: Record<Campaign["status"], string> = {
  requested: "New request",
  accepted: "Accepted",
  declined: "Declined",
  posted: "Posted",
  completed: "Completed",
};

export default function CreatorStudio() {
  const { user, ready, withLogin } = useAuth();
  const [creator, setCreator] = useState<Creator | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [form, setForm] = useState({ handle: "", name: "", platform: "instagram", followers: 1000, niches: "food", area: "", ratePerPost: 1000, bio: "" });
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const load = () =>
    api<{ creator: Creator | null; campaigns: Campaign[] }>("/api/creators/me").then((r) => {
      setCreator(r.creator);
      setCampaigns(r.campaigns);
      if (r.creator)
        setForm({ handle: r.creator.handle, name: r.creator.name, platform: r.creator.platform, followers: r.creator.followers, niches: r.creator.niches.join(", "), area: r.creator.area ?? "", ratePerPost: r.creator.ratePerPost, bio: r.creator.bio ?? "" });
      setLoaded(true);
    });

  useEffect(() => {
    if (user) load().catch(() => setLoaded(true));
  }, [user]);

  if (ready && !user)
    return (
      <main className="page-narrow">
        <PageHeader title="Creator studio" description="Get paid by local businesses for posts your followers love." />
        <EmptyState
          className="mt-8"
          icon="camera"
          title="Log in to set up your profile"
          body="Businesses find you in the marketplace and send campaign requests here."
          action={
            <button onClick={() => withLogin()} className="btn-primary">
              Log in
            </button>
          }
        />
      </main>
    );

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      await load();
      toast.success(ok);
    } catch (e) {
      toast.error(e);
    }
  };

  const open = campaigns.filter((c) => c.status === "requested").length;

  const profile = (
    <section aria-labelledby="profile-title" className={`panel p-4 sm:p-5 ${creator ? "" : "order-first"}`}>
      <h2 id="profile-title" className="section-title">
        Profile
      </h2>
      <p className="section-desc mb-5">{creator ? "This is what businesses see in the marketplace." : "Fill this in to appear in the marketplace."}</p>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          await act(
            () =>
              api("/api/creators/me", {
                body: { ...form, followers: Number(form.followers), ratePerPost: Number(form.ratePerPost), niches: form.niches.split(",").map((s) => s.trim()).filter(Boolean), area: form.area || undefined, bio: form.bio || undefined },
              }),
            "Profile saved — you're in the marketplace"
          );
          setSaving(false);
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <div>
            <label htmlFor="cr-handle" className="label">
              Handle
            </label>
            <input id="cr-handle" required value={form.handle} onChange={(e) => setForm({ ...form, handle: e.target.value })} placeholder="@handle" autoComplete="off" className="input" />
          </div>
          <div>
            <label htmlFor="cr-name" className="label">
              Display name
            </label>
            <input id="cr-name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Display name" className="input" />
          </div>
          <div>
            <label htmlFor="cr-platform" className="label">
              Platform
            </label>
            <select id="cr-platform" value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value })} className="input capitalize">
              {["instagram", "youtube", "facebook", "moj"].map((p) => (
                <option key={p} value={p}>
                  {p[0].toUpperCase() + p.slice(1)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="cr-followers" className="label">
              Followers
            </label>
            <input id="cr-followers" type="number" min={0} inputMode="numeric" value={form.followers} onChange={(e) => setForm({ ...form, followers: Number(e.target.value) })} placeholder="Followers" className="input tabular-nums" />
          </div>
          <div>
            <label htmlFor="cr-niches" className="label">
              Niches
            </label>
            <input id="cr-niches" value={form.niches} onChange={(e) => setForm({ ...form, niches: e.target.value })} placeholder="food, cafes" className="input" aria-describedby="cr-niches-hint" />
            <p id="cr-niches-hint" className="hint">
              Separate with commas.
            </p>
          </div>
          <div>
            <label htmlFor="cr-rate" className="label">
              Rate per post (₹)
            </label>
            <input id="cr-rate" type="number" min={0} inputMode="numeric" value={form.ratePerPost} onChange={(e) => setForm({ ...form, ratePerPost: Number(e.target.value) })} placeholder="₹ per post" className="input tabular-nums" />
          </div>
        </div>
        <div>
          <label htmlFor="cr-area" className="label">
            Area
          </label>
          <input id="cr-area" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} placeholder="Area (e.g. Civil Lines)" className="input" />
        </div>
        <div>
          <label htmlFor="cr-bio" className="label">
            Short bio
          </label>
          <textarea id="cr-bio" rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="Short bio" className="input" />
        </div>
        <button disabled={saving} className="btn-primary w-full sm:w-auto lg:w-full">
          {saving ? "Saving…" : creator ? "Save changes" : "Create profile"}
        </button>
      </form>
    </section>
  );

  return (
    <main className="page">
      <PageHeader
        eyebrow="Creator studio"
        title={creator ? `@${creator.handle}` : "Set up your creator profile"}
        description={creator ? "Campaign requests from local businesses, and your marketplace profile." : "Get paid by local businesses for posts your followers love."}
      />

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <section aria-labelledby="camp-title" className="min-w-0">
          <h2 id="camp-title" className="section-title mb-3">
            Campaign requests {open > 0 && <span className="badge-warning ml-1 align-[2px]">{open} new</span>}
          </h2>
          {!loaded ? (
            <div aria-hidden className="space-y-3">
              {[0, 1].map((i) => (
                <div key={i} className="skeleton h-32" />
              ))}
            </div>
          ) : campaigns.length === 0 ? (
            <EmptyState icon="inbox" title="No requests yet" body={creator ? "Businesses find you in the marketplace. Requests land here." : "Create your profile to start receiving requests."} />
          ) : (
            <ul className="panel divide-y divide-line">
              {campaigns.map((c) => (
                <li key={c._id} className="p-4 sm:p-5">
                  <div className="flex items-start gap-3">
                    <BizAvatar b={c.business} size={44} />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold leading-snug text-ink">{c.business.name}</p>
                      <p className="text-sm text-ink-3">
                        <span className="font-medium tabular-nums text-ink-2">₹{c.budget.toLocaleString("en-IN")}</span> · {c.business.area}
                      </p>
                    </div>
                    <span className={`${statusBadge[c.status]} shrink-0`}>{statusText[c.status]}</span>
                  </div>
                  <p className="mt-3 text-sm text-ink-2">{c.brief}</p>
                  {c.deal && c.status !== "requested" && c.status !== "declined" && (
                    <p className="mt-3 rounded-md bg-subtle px-3 py-2 text-sm text-ink-2">
                      Tracked deal <span className="font-medium text-ink">{c.deal.title}</span>: <span className="tabular-nums">{c.deal.claimedCount}</span> claimed ·{" "}
                      <span className="font-semibold tabular-nums text-ink">{c.deal.redeemedCount} walked in</span>
                    </p>
                  )}
                  {c.postUrl && (
                    <a href={c.postUrl} target="_blank" rel="noreferrer" className="link mt-2 inline-block text-sm">
                      View post
                    </a>
                  )}
                  {c.status === "requested" && (
                    <div className="mt-4 grid grid-cols-2 gap-2 sm:flex">
                      <button onClick={() => act(() => api(`/api/campaigns/${c._id}/respond`, { body: { accept: true } }), "Accepted! Your tracked deal is live")} className="btn-primary">
                        Accept
                      </button>
                      <button onClick={() => act(() => api(`/api/campaigns/${c._id}/respond`, { body: { accept: false } }), "Declined")} className="btn-secondary">
                        Decline
                      </button>
                    </div>
                  )}
                  {c.status === "accepted" && (
                    <form
                      className="mt-4 flex flex-col gap-2 sm:flex-row"
                      onSubmit={(e) => {
                        e.preventDefault();
                        act(() => api(`/api/campaigns/${c._id}/posted`, { body: { postUrl: urls[c._id] } }), "Marked as posted");
                      }}
                    >
                      <label htmlFor={`post-${c._id}`} className="sr-only">
                        Link to your post
                      </label>
                      <input id={`post-${c._id}`} required type="url" value={urls[c._id] ?? ""} onChange={(e) => setUrls({ ...urls, [c._id]: e.target.value })} placeholder="Link to your post" className="input min-w-0 flex-1" />
                      <button className="btn-primary min-h-11">Mark as posted</button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {profile}
      </div>
    </main>
  );
}
