"use client";

import { useMemo, useState } from "react";
import { Check, Copy, ArrowRight } from "lucide-react";
import { buildUtmUrl } from "@/lib/validators";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function UtmBuilderPanel({ onUseUrl, compact = false }) {
  const [baseUrl, setBaseUrl] = useState("");
  const [source, setSource] = useState("");
  const [medium, setMedium] = useState("");
  const [campaign, setCampaign] = useState("");
  const [term, setTerm] = useState("");
  const [content, setContent] = useState("");
  const [copied, setCopied] = useState(false);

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

  return (
    <div className={compact ? "space-y-4" : "space-y-5 rounded-2xl border border-border bg-card p-6 shadow-xs"}>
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
                Shorten
                <ArrowRight className="size-3.5" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
