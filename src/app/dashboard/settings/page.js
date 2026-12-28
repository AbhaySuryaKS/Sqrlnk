"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { ExternalLink, Globe, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const [user, setUser] = useState(null);
  const [domains, setDomains] = useState([]);
  const [newDomain, setNewDomain] = useState("");
  const [domainErr, setDomainErr] = useState("");

  const [bioHandle, setBioHandle] = useState("");
  const [bioName, setBioName] = useState("");
  const [bioText, setBioText] = useState("");
  const [bioLinks, setBioLinks] = useState([]);
  const [bioMsg, setBioMsg] = useState("");
  const [bioErr, setBioErr] = useState("");
  const [savingBio, setSavingBio] = useState(false);

  const loadAll = async () => {
    const [meRes, domRes, bioRes] = await Promise.all([
      fetch("/api/me"),
      fetch("/api/domains"),
      fetch("/api/bio"),
    ]);
    if (meRes.ok) {
      const m = await meRes.json();
      setUser(m.user || null);
    }
    if (domRes.ok) {
      const d = await domRes.json();
      setDomains(d.domains || []);
    }
    if (bioRes.ok) {
      const b = await bioRes.json();
      if (b.bio) {
        setBioHandle(b.bio.handle || "");
        setBioName(b.bio.display_name || "");
        setBioText(b.bio.bio || "");
        setBioLinks(Array.isArray(b.bio.links) ? b.bio.links : []);
      }
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/me"),
      fetch("/api/domains"),
      fetch("/api/bio"),
    ])
      .then(async ([meRes, domRes, bioRes]) => {
        if (!active) return;
        if (meRes.ok) {
          const m = await meRes.json();
          setUser(m.user || null);
        }
        if (domRes.ok) {
          const d = await domRes.json();
          setDomains(d.domains || []);
        }
        if (bioRes.ok) {
          const b = await bioRes.json();
          if (b.bio) {
            setBioHandle(b.bio.handle || "");
            setBioName(b.bio.display_name || "");
            setBioText(b.bio.bio || "");
            setBioLinks(Array.isArray(b.bio.links) ? b.bio.links : []);
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const addDomain = async (e) => {
    e.preventDefault();
    setDomainErr("");
    const res = await fetch("/api/domains", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ domain: newDomain.trim() }),
    });
    const json = await res.json();
    if (!res.ok) {
      setDomainErr(json.error || "Could not add domain.");
      return;
    }
    setNewDomain("");
    loadAll();
  };

  const deleteDomain = async (id) => {
    const res = await fetch(`/api/domains?id=${id}`, { method: "DELETE" });
    if (res.ok) loadAll();
  };

  const saveBio = async (e) => {
    e.preventDefault();
    setBioErr("");
    setBioMsg("");
    setSavingBio(true);
    try {
      const res = await fetch("/api/bio", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          handle: bioHandle,
          display_name: bioName,
          bio: bioText,
          links: bioLinks,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBioErr(json.error || "Could not save bio page.");
        return;
      }
      setBioMsg("Bio page saved.");
    } finally {
      setSavingBio(false);
    }
  };

  const addBioLink = () => {
    setBioLinks((prev) => [...prev, { label: "", url: "" }]);
  };

  const updateBioLink = (idx, key, val) => {
    setBioLinks((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [key]: val } : item))
    );
  };

  const removeBioLink = (idx) => {
    setBioLinks((prev) => prev.filter((_, i) => i !== idx));
  };

  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage your account, appearance, custom domains, and Bio Link page.
        </p>
      </div>

      {/* Account */}
      <section className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">Account</h2>
            <p className="text-xs text-muted-foreground">
              Your profile and current plan
            </p>
          </div>
          <Badge variant="outline">{user?.plan || "free"} plan</Badge>
        </div>

        <div className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Name
            </p>
            <p className="mt-1 font-medium">{user?.name || "—"}</p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Email
            </p>
            <p className="mt-1 font-mono text-xs">{user?.email || "—"}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-border pt-4">
          <Button variant="outline" size="sm" render={<Link href="/forgot-password" />}>
            Change / Reset Password
          </Button>
          <Button variant="outline" size="sm" render={<Link href="/pricing" />}>
            View Plans
          </Button>
        </div>
      </section>

      {/* Appearance */}
      <section className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-xs">
        <div>
          <h2 className="text-base font-semibold">Appearance</h2>
          <p className="text-xs text-muted-foreground">
            Choose light, dark, or match your system preference.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {["light", "dark", "system"].map((mode) => (
            <Button
              key={mode}
              type="button"
              size="sm"
              variant={theme === mode ? "default" : "outline"}
              onClick={() => setTheme(mode)}
              className="capitalize"
            >
              {mode}
            </Button>
          ))}
        </div>
      </section>

      {/* Custom Domains */}
      <section className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-xs">
        <div>
          <h2 className="text-base font-semibold">Custom Branded Domains</h2>
          <p className="text-xs text-muted-foreground">
            Register a custom subdomain (e.g. go.yourbrand.com) and add its DNS TXT token.
          </p>
        </div>

        {domainErr && (
          <Alert variant="destructive">
            <AlertDescription>{domainErr}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={addDomain} className="flex flex-col gap-2 sm:flex-row">
          <Input
            placeholder="go.yourbrand.com"
            value={newDomain}
            onChange={(e) => setNewDomain(e.target.value)}
            required
          />
          <Button type="submit" className="shrink-0">
            <Plus className="size-3.5" />
            Add Domain
          </Button>
        </form>

        {domains.length === 0 ? (
          <p className="text-xs text-muted-foreground">No custom domains registered yet.</p>
        ) : (
          <div className="space-y-2">
            {domains.map((d) => (
              <div
                key={d.id}
                className="flex flex-col justify-between gap-2 border border-border bg-muted/20 p-3 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <Globe className="size-3.5 text-muted-foreground" />
                    <span className="font-mono text-xs font-semibold">{d.domain}</span>
                    <Badge variant={d.is_verified ? "success" : "warning"}>
                      {d.is_verified ? "Verified" : "Pending DNS"}
                    </Badge>
                  </div>
                  <p className="truncate font-mono text-[11px] text-muted-foreground">
                    TXT: {d.verification_token}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => deleteDomain(d.id)}
                >
                  <Trash2 className="size-3.5 text-destructive" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bio Link Page */}
      <section className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">Bio Link Page</h2>
            <p className="text-xs text-muted-foreground">
              Publish a clean link-in-bio page at <code className="font-mono">/bio/your-handle</code>.
            </p>
          </div>
          {bioHandle && (
            <Button
              variant="outline"
              size="sm"
              render={<Link href={`/bio/${bioHandle}`} target="_blank" />}
            >
              Open Page
              <ExternalLink className="size-3.5" />
            </Button>
          )}
        </div>

        {bioErr && (
          <Alert variant="destructive">
            <AlertDescription>{bioErr}</AlertDescription>
          </Alert>
        )}
        {bioMsg && (
          <Alert variant="success">
            <AlertDescription>{bioMsg}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={saveBio} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="bio-handle">Handle</Label>
              <Input
                id="bio-handle"
                placeholder="your-name"
                value={bioHandle}
                onChange={(e) => setBioHandle(e.target.value)}
                className="font-mono"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bio-name">Display Name</Label>
              <Input
                id="bio-name"
                placeholder="Your Name"
                value={bioName}
                onChange={(e) => setBioName(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bio-text">Short Bio</Label>
            <Textarea
              id="bio-text"
              rows={2}
              value={bioText}
              onChange={(e) => setBioText(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Profile Buttons</Label>
              <Button type="button" variant="outline" size="xs" onClick={addBioLink}>
                <Plus className="size-3" />
                Add Link
              </Button>
            </div>
            {bioLinks.map((item, idx) => (
              <div key={idx} className="flex flex-col gap-2 sm:flex-row">
                <Input
                  placeholder="Label"
                  value={item.label}
                  onChange={(e) => updateBioLink(idx, "label", e.target.value)}
                />
                <Input
                  type="url"
                  placeholder="https://..."
                  value={item.url}
                  onChange={(e) => updateBioLink(idx, "url", e.target.value)}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => removeBioLink(idx)}
                >
                  <Trash2 className="size-3.5 text-destructive" />
                </Button>
              </div>
            ))}
          </div>

          <Button type="submit" disabled={savingBio}>
            {savingBio ? "Saving..." : "Save Bio Page"}
          </Button>
        </form>
      </section>
    </div>
  );
}
