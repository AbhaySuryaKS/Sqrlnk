"use client";

import { useEffect, useMemo, useState } from "react";
import { Bookmark, Check, Copy, X } from "lucide-react";
import { buildUtmUrl } from "@/lib/validators";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";

export function UtmBuilderPanel({
  onUseUrl,
  compact = false,
  initialUrl = "",
  useLabel = "Shorten",
}) {
  const toast = useToast();
  const [baseUrl, setBaseUrl] = useState(initialUrl);
  const [source, setSource] = useState("");
  const [medium, setMedium] = useState("");
  const [campaign, setCampaign] = useState("");
  const [term, setTerm] = useState("");
  const [content, setContent] = useState("");
  const [copied, setCopied] = useState(false);

  const [presets, setPresets] = useState([]);
  const [presetName, setPresetName] = useState("");
  const [savingPreset, setSavingPreset] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/utm-presets")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.presets) setPresets(d.presets);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const result = useMemo(() => {
    if (!baseUrl.trim()) return { url: "", error: null };
    return buildUtmUrl(baseUrl, {
      utm_source: source,
      utm_medium: medium,
      utm_campaign: campaign,
      utm_term: term,
      utm_content: content,
    });
  }, [baseUrl, source, medium, campaign, term, content]);

  const handleCopy = async () => {
    if (!result.url) return;
    await navigator.clipboard.writeText(result.url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const applyPreset = (p) => {
    setSource(p.utm_source || "");
    setMedium(p.utm_medium || "");
    setCampaign(p.utm_campaign || "");
    setTerm(p.utm_term || "");
    setContent(p.utm_content || "");
    toast.info(`Applied preset "${p.name}".`);
  };

  const savePreset = async () => {
    if (!presetName.trim()) {
      toast.error("Enter a preset name first.");
      return;
    }
    setSavingPreset(true);
    try {
      const res = await fetch("/api/utm-presets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: presetName.trim(),
          utm_source: source,
          utm_medium: medium,
          utm_campaign: campaign,
          utm_term: term,
          utm_content: content,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Sign in to save UTM presets.");
        return;
      }
      setPresets((prev) => [json.preset, ...prev]);
      setPresetName("");
      toast.success("UTM preset saved.");
    } catch {
      toast.error("Could not save preset.");
    } finally {
      setSavingPreset(false);
    }
  };

  const deletePreset = async (id) => {
    const res = await fetch(`/api/utm-presets?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setPresets((prev) => prev.filter((p) => p.id !== id));
    }
  };

  return (
    <div className={compact ? "space-y-4" : "space-y-5 rounded-2xl border border-border bg-card p-6 shadow-xs"}>
      {presets.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-border pb-3">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mr-1">
            Presets:
          </span>
          {presets.map((p) => (
            <span
              key={p.id}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/40 px-2.5 py-1 text-xs"
            >
              <button
                type="button"
                onClick={() => applyPreset(p)}
                className="cursor-pointer font-medium text-foreground hover:text-primary"
              >
                {p.name}
              </button>
              <button
                type="button"
                onClick={() => deletePreset(p.id)}
                aria-label={`Remove preset ${p.name}`}
                className="cursor-pointer text-muted-foreground hover:text-destructive"
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="utm-base">Website URL *</Label>
        <Input
          id="utm-base"
          type="url"
          placeholder="https://example.com/launch"
          value={baseUrl}
          onChange={(e) => setBaseUrl(e.target.value)}
        />
        {result.error && (
          <p className="text-xs text-destructive">{result.error}</p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="utm-source">utm_source</Label>
          <Input
            id="utm-source"
            placeholder="newsletter"
            value={source}
            onChange={(e) => setSource(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="utm-medium">utm_medium</Label>
          <Input
            id="utm-medium"
            placeholder="email"
            value={medium}
            onChange={(e) => setMedium(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="utm-campaign">utm_campaign</Label>
          <Input
            id="utm-campaign"
            placeholder="spring_launch"
            value={campaign}
            onChange={(e) => setCampaign(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="utm-term">utm_term</Label>
          <Input
            id="utm-term"
            placeholder="link_shortener"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
          />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="utm-content">utm_content</Label>
          <Input
            id="utm-content"
            placeholder="header_cta"
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-center">
        <Input
          placeholder="Save parameters as preset..."
          value={presetName}
          onChange={(e) => setPresetName(e.target.value)}
          className="sm:max-w-xs"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={savePreset}
          loading={savingPreset}
        >
          <Bookmark className="size-3.5" />
          Save Preset
        </Button>
      </div>

      <div className="space-y-2 border-t border-border pt-4">
        <Label>Generated Campaign URL</Label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            readOnly
            value={result.url}
            placeholder="Enter a valid http:// or https:// URL above..."
            className="font-mono text-xs"
          />
          <div className="flex shrink-0 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleCopy}
              disabled={!result.url}
            >
              {copied ? (
                <Check className="size-3.5" />
              ) : (
                <Copy className="size-3.5" />
              )}
              {copied ? "Copied" : "Copy"}
            </Button>
            {onUseUrl && (
              <Button
                type="button"
                onClick={() => result.url && onUseUrl(result.url)}
                disabled={!result.url}
              >
                {useLabel}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
