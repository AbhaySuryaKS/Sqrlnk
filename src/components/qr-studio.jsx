"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  Bookmark,
  Calendar,
  Contact,
  Download,
  Image as ImageIcon,
  Link2,
  Lock,
  MapPin,
  Wallet,
  Wifi,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";

export function QrCodeDisplay({
  value,
  size = 200,
  fgColor = "#000000",
  bgColor = "#ffffff",
  transparentBg = false,
  dotStyle = "square",
  errorCorrectionLevel = "M",
  logoUrl = "",
  frameText = "",
  showDownloads = true,
  filename = "sqrlnk-qr",
}) {
  const canvasRef = useRef(null);
  const [svgMarkup, setSvgMarkup] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const target = value?.trim();
    if (!target) return;

    const effectiveBg = transparentBg ? "#00000000" : bgColor || "#ffffff";
    const effectiveFg = fgColor || "#000000";

    const render = async () => {
      try {
        setError("");
        const canvas = canvasRef.current;
        if (canvas) {
          if (dotStyle === "rounded") {
            const qr = QRCode.create(target, {
              errorCorrectionLevel: logoUrl ? "H" : errorCorrectionLevel,
            });
            const count = qr.modules.size;
            const margin = 2;
            const totalModules = count + margin * 2;
            const cellSize = size / totalModules;
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext("2d");
            ctx.clearRect(0, 0, size, size);
            if (!transparentBg) {
              ctx.fillStyle = effectiveBg;
              ctx.fillRect(0, 0, size, size);
            }
            ctx.fillStyle = effectiveFg;
            const radius = cellSize * 0.35;
            for (let r = 0; r < count; r++) {
              for (let c = 0; c < count; c++) {
                if (qr.modules.get(r, c)) {
                  const x = (c + margin) * cellSize;
                  const y = (r + margin) * cellSize;
                  ctx.beginPath();
                  ctx.roundRect(x + 0.3, y + 0.3, cellSize - 0.6, cellSize - 0.6, radius);
                  ctx.fill();
                }
              }
            }
          } else {
            await QRCode.toCanvas(canvas, target, {
              width: size,
              margin: 2,
              errorCorrectionLevel: logoUrl ? "H" : errorCorrectionLevel,
              color: {
                dark: effectiveFg,
                light: effectiveBg,
              },
            });
          }

          if (logoUrl && active) {
            const ctx = canvas.getContext("2d");
            const img = new window.Image();
            img.crossOrigin = "anonymous";
            img.onload = () => {
              const logoSize = Math.floor(size * 0.2);
              const x = Math.floor((size - logoSize) / 2);
              const y = Math.floor((size - logoSize) / 2);
              const pad = 4;
              if (!transparentBg) {
                ctx.fillStyle = bgColor || "#ffffff";
                ctx.fillRect(x - pad, y - pad, logoSize + pad * 2, logoSize + pad * 2);
              } else {
                ctx.clearRect(x - pad, y - pad, logoSize + pad * 2, logoSize + pad * 2);
              }
              ctx.drawImage(img, x, y, logoSize, logoSize);
            };
            img.src = logoUrl;
          }
        }

        const svg = await QRCode.toString(target, {
          type: "svg",
          margin: 2,
          errorCorrectionLevel: logoUrl ? "H" : errorCorrectionLevel,
          color: {
            dark: effectiveFg,
            light: effectiveBg,
          },
        });
        if (active) setSvgMarkup(svg);
      } catch (err) {
        if (active) setError(err?.message || "Failed to generate QR code.");
      }
    };

    render();
    return () => {
      active = false;
    };
  }, [value, size, fgColor, bgColor, transparentBg, dotStyle, errorCorrectionLevel, logoUrl]);

  const downloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `${filename}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const downloadSvg = () => {
    if (!svgMarkup) return;
    const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.download = `${filename}.svg`;
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (error) {
    return (
      <div className="border border-destructive/30 bg-destructive/5 p-4 text-xs text-destructive">
        {error}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className={`flex flex-col items-center rounded-xl border border-border p-3 shadow-xs ${
          transparentBg ? "bg-grid-subtle" : ""
        }`}
        style={transparentBg ? undefined : { backgroundColor: bgColor || "#ffffff" }}
      >
        <canvas
          ref={canvasRef}
          width={size}
          height={size}
          className="block max-w-full"
        />
        {frameText ? (
          <p
            className="mt-2 text-center text-xs font-semibold uppercase tracking-widest"
            style={{ color: fgColor || "#000000" }}
          >
            {frameText}
          </p>
        ) : null}
      </div>

      {showDownloads && (
        <div className="flex w-full flex-wrap items-center justify-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={downloadPng}>
            <Download className="size-3.5" />
            PNG
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={downloadSvg}>
            <Download className="size-3.5" />
            SVG
          </Button>
        </div>
      )}
    </div>
  );
}

export function QrStudio({
  initialUrl = "",
  initialConfig = null,
  isAuthenticated = false,
  folders = [],
  onSave,
  saving = false,
}) {
  const toast = useToast();
  const [qrMode, setQrMode] = useState("url"); // "url" | "wifi" | "vcard"
  const [title, setTitle] = useState(initialConfig?.title || "");
  const [folderId, setFolderId] = useState(initialConfig?.folderId || "");
  const [url, setUrl] = useState(initialConfig?.url || initialUrl || "");

  // Wi-Fi fields
  const [wifiSsid, setWifiSsid] = useState("");
  const [wifiPassword, setWifiPassword] = useState("");
  const [wifiAuth, setWifiAuth] = useState("WPA");
  const [wifiHidden, setWifiHidden] = useState(false);

  // vCard fields
  const [vcName, setVcName] = useState("");
  const [vcPhone, setVcPhone] = useState("");
  const [vcEmail, setVcEmail] = useState("");
  const [vcOrg, setVcOrg] = useState("");
  const [vcWebsite, setVcWebsite] = useState("");

  // Event fields
  const [evTitle, setEvTitle] = useState("");
  const [evLocation, setEvLocation] = useState("");
  const [evStart, setEvStart] = useState("");
  const [evEnd, setEvEnd] = useState("");

  // Location fields
  const [locLat, setLocLat] = useState("");
  const [locLng, setLocLng] = useState("");

  // UPI / Payment fields
  const [upiId, setUpiId] = useState("");
  const [upiName, setUpiName] = useState("");
  const [upiAmount, setUpiAmount] = useState("");
  const [upiNote, setUpiNote] = useState("");

  // Styling
  const [fgColor, setFgColor] = useState(initialConfig?.fgColor || "#000000");
  const [bgColor, setBgColor] = useState(initialConfig?.bgColor || "#ffffff");
  const [transparentBg, setTransparentBg] = useState(false);
  const [dotStyle, setDotStyle] = useState("square");
  const [ecc, setEcc] = useState(initialConfig?.ecc || "M");
  const [size, setSize] = useState(initialConfig?.size || 240);
  const [frameText, setFrameText] = useState(initialConfig?.frameText || "");
  const [logoUrl, setLogoUrl] = useState(initialConfig?.logoUrl || "");

  const computedValue = (() => {
    if (qrMode === "wifi") {
      if (!wifiSsid.trim()) return "";
      const esc = (s) => String(s || "").replace(/([\\;,:"])/g, "\\$1");
      const passPart = wifiAuth === "nopass" ? "" : `P:${esc(wifiPassword)};`;
      return `WIFI:T:${wifiAuth};S:${esc(wifiSsid)};${passPart}H:${wifiHidden ? "true" : "false"};;`;
    }
    if (qrMode === "vcard") {
      if (!vcName.trim() && !vcPhone.trim() && !vcEmail.trim()) return "";
      const lines = [
        "BEGIN:VCARD",
        "VERSION:3.0",
        `FN:${vcName.trim()}`,
        vcOrg.trim() ? `ORG:${vcOrg.trim()}` : "",
        vcPhone.trim() ? `TEL;TYPE=CELL:${vcPhone.trim()}` : "",
        vcEmail.trim() ? `EMAIL:${vcEmail.trim()}` : "",
        vcWebsite.trim() ? `URL:${vcWebsite.trim()}` : "",
        "END:VCARD",
      ].filter(Boolean);
      return lines.join("\n");
    }
    if (qrMode === "event") {
      if (!evTitle.trim()) return "";
      const fmtDt = (val) => {
        if (!val) return "";
        const d = new Date(val);
        if (Number.isNaN(d.getTime())) return "";
        return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
      };
      const lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "BEGIN:VEVENT",
        `SUMMARY:${evTitle.trim()}`,
        evLocation.trim() ? `LOCATION:${evLocation.trim()}` : "",
        fmtDt(evStart) ? `DTSTART:${fmtDt(evStart)}` : "",
        fmtDt(evEnd) ? `DTEND:${fmtDt(evEnd)}` : "",
        "END:VEVENT",
        "END:VCALENDAR",
      ].filter(Boolean);
      return lines.join("\n");
    }
    if (qrMode === "location") {
      if (!locLat.trim() || !locLng.trim()) return "";
      return `geo:${locLat.trim()},${locLng.trim()}`;
    }
    if (qrMode === "upi") {
      if (!upiId.trim()) return "";
      const params = new URLSearchParams({ pa: upiId.trim() });
      if (upiName.trim()) params.set("pn", upiName.trim());
      if (upiAmount.trim()) params.set("am", upiAmount.trim());
      if (upiNote.trim()) params.set("tn", upiNote.trim());
      params.set("cu", "INR");
      return `upi://pay?${params.toString()}`;
    }
    return url.trim();
  })();

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 300 * 1024) {
      toast.error("Please choose an image smaller than 300 KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setLogoUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveClick = async (e) => {
    e.preventDefault();
    if (!onSave) return;
    if (!computedValue) {
      toast.error("Enter QR content first.");
      return;
    }
    if (!title.trim()) {
      toast.error("Enter a name to save this QR code.");
      return;
    }
    const saved = await onSave({
      title: title.trim(),
      folder_id: folderId || null,
      target_url: computedValue,
      fg_color: fgColor,
      bg_color: transparentBg ? "#00000000" : bgColor,
      ecc,
      size,
      frame_text: frameText.trim(),
      logo_url: logoUrl,
    });
    if (saved) {
      setTitle("");
      setFolderId("");
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-xs lg:col-span-3">
        <Tabs
          value={isAuthenticated ? qrMode : "url"}
          onValueChange={(v) => {
            if (isAuthenticated || v === "url") setQrMode(v);
          }}
        >
          <TabsList className="flex-wrap">
            <TabsTrigger value="url">
              <Link2 className="size-3.5" />
              URL
            </TabsTrigger>
            {isAuthenticated && (
              <>
                <TabsTrigger value="wifi">
                  <Wifi className="size-3.5" />
                  Wi-Fi
                </TabsTrigger>
                <TabsTrigger value="vcard">
                  <Contact className="size-3.5" />
                  vCard
                </TabsTrigger>
                <TabsTrigger value="event">
                  <Calendar className="size-3.5" />
                  Event
                </TabsTrigger>
                <TabsTrigger value="location">
                  <MapPin className="size-3.5" />
                  Location
                </TabsTrigger>
                <TabsTrigger value="upi">
                  <Wallet className="size-3.5" />
                  UPI
                </TabsTrigger>
              </>
            )}
          </TabsList>

          <TabsContent value="url" className="space-y-2 pt-4">
            <Label htmlFor="qr-url">Destination URL or text</Label>
            <Input
              id="qr-url"
              type="text"
              placeholder="https://example.com"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Point to a Sqrlnk short URL to change the destination anytime without reprinting.
            </p>
          </TabsContent>

          <TabsContent value="wifi" className="space-y-3 pt-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="wifi-ssid">Network Name (SSID)</Label>
                <Input
                  id="wifi-ssid"
                  placeholder="MyGuestWiFi"
                  value={wifiSsid}
                  onChange={(e) => setWifiSsid(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wifi-auth">Security</Label>
                <NativeSelect
                  id="wifi-auth"
                  value={wifiAuth}
                  onChange={(e) => setWifiAuth(e.target.value)}
                >
                  <option value="WPA">WPA / WPA2</option>
                  <option value="WEP">WEP</option>
                  <option value="nopass">None (Open)</option>
                </NativeSelect>
              </div>
            </div>
            {wifiAuth !== "nopass" && (
              <div className="space-y-1.5">
                <Label htmlFor="wifi-pass">Password</Label>
                <Input
                  id="wifi-pass"
                  type="text"
                  placeholder="Network password"
                  value={wifiPassword}
                  onChange={(e) => setWifiPassword(e.target.value)}
                />
              </div>
            )}
            <div className="flex items-center justify-between pt-1">
              <Label htmlFor="wifi-hidden" className="text-xs text-muted-foreground">
                Hidden network
              </Label>
              <Switch
                id="wifi-hidden"
                checked={wifiHidden}
                onCheckedChange={setWifiHidden}
              />
            </div>
          </TabsContent>

          <TabsContent value="vcard" className="space-y-3 pt-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="vc-name">Full Name</Label>
                <Input
                  id="vc-name"
                  placeholder="Jane Doe"
                  value={vcName}
                  onChange={(e) => setVcName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="vc-org">Company / Role</Label>
                <Input
                  id="vc-org"
                  placeholder="Acme Inc."
                  value={vcOrg}
                  onChange={(e) => setVcOrg(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="vc-phone">Phone</Label>
                <Input
                  id="vc-phone"
                  type="tel"
                  placeholder="+1 555 010 9999"
                  value={vcPhone}
                  onChange={(e) => setVcPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="vc-email">Email</Label>
                <Input
                  id="vc-email"
                  type="email"
                  placeholder="jane@example.com"
                  value={vcEmail}
                  onChange={(e) => setVcEmail(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="vc-web">LinkedIn / GitHub / Website</Label>
              <Input
                id="vc-web"
                type="url"
                placeholder="https://github.com/janedoe"
                value={vcWebsite}
                onChange={(e) => setVcWebsite(e.target.value)}
              />
            </div>
          </TabsContent>

          <TabsContent value="event" className="space-y-3 pt-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ev-title">Event Title</Label>
                <Input
                  id="ev-title"
                  placeholder="Product Launch"
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ev-loc">Location (optional)</Label>
                <Input
                  id="ev-loc"
                  placeholder="Room 204 / Zoom"
                  value={evLocation}
                  onChange={(e) => setEvLocation(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ev-start">Start</Label>
                <Input
                  id="ev-start"
                  type="datetime-local"
                  value={evStart}
                  onChange={(e) => setEvStart(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ev-end">End</Label>
                <Input
                  id="ev-end"
                  type="datetime-local"
                  value={evEnd}
                  onChange={(e) => setEvEnd(e.target.value)}
                />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="location" className="space-y-3 pt-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="loc-lat">Latitude</Label>
                <Input
                  id="loc-lat"
                  placeholder="12.9716"
                  value={locLat}
                  onChange={(e) => setLocLat(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="loc-lng">Longitude</Label>
                <Input
                  id="loc-lng"
                  placeholder="77.5946"
                  value={locLng}
                  onChange={(e) => setLocLng(e.target.value)}
                />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="upi" className="space-y-3 pt-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="upi-id">UPI ID</Label>
                <Input
                  id="upi-id"
                  placeholder="name@upi"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="upi-name">Payee Name (optional)</Label>
                <Input
                  id="upi-name"
                  placeholder="Sqrlnk Studio"
                  value={upiName}
                  onChange={(e) => setUpiName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="upi-amt">Amount (optional)</Label>
                <Input
                  id="upi-amt"
                  type="number"
                  min="1"
                  step="0.01"
                  placeholder="199"
                  value={upiAmount}
                  onChange={(e) => setUpiAmount(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="upi-note">Note (optional)</Label>
                <Input
                  id="upi-note"
                  placeholder="Invoice #104"
                  value={upiNote}
                  onChange={(e) => setUpiNote(e.target.value)}
                />
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="qr-size">Export Size</Label>
            <NativeSelect
              id="qr-size"
              value={size}
              onChange={(e) => setSize(Number(e.target.value))}
            >
              <option value={180}>Small (180px)</option>
              <option value={240}>Medium (240px)</option>
              <option value={320}>Large (320px)</option>
              <option value={480}>Print (480px)</option>
            </NativeSelect>
          </div>
          <div className="space-y-2">
            <Label htmlFor="qr-ecc">Error Correction</Label>
            <NativeSelect
              id="qr-ecc"
              value={ecc}
              onChange={(e) => setEcc(e.target.value)}
            >
              <option value="L">Low (7%)</option>
              <option value="M">Medium (15%)</option>
              <option value="Q">Quartile (25%)</option>
              <option value="H">High (30%)</option>
            </NativeSelect>
          </div>
        </div>

        <div className="border-t border-border pt-5">
          <div className="mb-4 flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-widest text-foreground">
              Custom Colors, Style &amp; Logo
            </p>
            {!isAuthenticated && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                <Lock className="size-3" />
                Sign in to unlock
              </span>
            )}
          </div>

          <div
            className={`space-y-4 ${
              !isAuthenticated ? "pointer-events-none opacity-50" : ""
            }`}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="qr-fg">Foreground Color</Label>
                <div className="flex items-center gap-2">
                  <input
                    id="qr-fg"
                    type="color"
                    value={fgColor}
                    onChange={(e) => setFgColor(e.target.value)}
                    disabled={!isAuthenticated}
                    className="h-10 w-12 cursor-pointer rounded-md border border-input bg-transparent p-0.5"
                  />
                  <Input
                    value={fgColor}
                    onChange={(e) => setFgColor(e.target.value)}
                    disabled={!isAuthenticated}
                    className="font-mono"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="qr-bg">Background Color</Label>
                  <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={transparentBg}
                      onChange={(e) => setTransparentBg(e.target.checked)}
                      disabled={!isAuthenticated}
                    />
                    Transparent
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id="qr-bg"
                    type="color"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    disabled={!isAuthenticated || transparentBg}
                    className="h-10 w-12 cursor-pointer rounded-md border border-input bg-transparent p-0.5 disabled:opacity-40"
                  />
                  <Input
                    value={transparentBg ? "transparent" : bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    disabled={!isAuthenticated || transparentBg}
                    className="font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="qr-dot-style">Dot Style</Label>
                <NativeSelect
                  id="qr-dot-style"
                  value={dotStyle}
                  onChange={(e) => setDotStyle(e.target.value)}
                  disabled={!isAuthenticated}
                >
                  <option value="square">Classic Square</option>
                  <option value="rounded">Rounded Dots</option>
                </NativeSelect>
              </div>
              <div className="space-y-2">
                <Label htmlFor="qr-frame">Frame CTA Text (optional)</Label>
                <Input
                  id="qr-frame"
                  placeholder="SCAN ME"
                  maxLength={28}
                  value={frameText}
                  onChange={(e) => setFrameText(e.target.value)}
                  disabled={!isAuthenticated}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="qr-logo">Center Logo (optional, PNG/SVG/JPG)</Label>
              <div className="flex items-center gap-2">
                <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-input px-3 text-xs font-medium transition-colors hover:bg-muted">
                  <ImageIcon className="size-3.5" />
                  Upload logo
                  <input
                    id="qr-logo"
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    disabled={!isAuthenticated}
                    className="hidden"
                  />
                </label>
                {logoUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setLogoUrl("")}
                  >
                    Remove
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center justify-between gap-5 rounded-2xl border border-border bg-card p-6 shadow-xs lg:col-span-2">
        <div className="flex w-full flex-1 flex-col items-center justify-center">
          {computedValue ? (
            <QrCodeDisplay
              value={computedValue}
              size={Math.min(size, 280)}
              fgColor={isAuthenticated ? fgColor : "#000000"}
              bgColor={isAuthenticated ? bgColor : "#ffffff"}
              transparentBg={isAuthenticated ? transparentBg : false}
              dotStyle={isAuthenticated ? dotStyle : "square"}
              errorCorrectionLevel={ecc}
              logoUrl={isAuthenticated ? logoUrl : ""}
              frameText={isAuthenticated ? frameText : ""}
              filename="sqrlnk-qr"
            />
          ) : (
            <div className="flex h-60 w-full flex-col items-center justify-center rounded-xl border border-dashed border-border p-6 text-center">
              <p className="text-sm font-medium text-foreground">
                Enter details to generate QR
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Your QR code will render live right here.
              </p>
            </div>
          )}
        </div>

        {isAuthenticated && onSave && (
          <form
            onSubmit={handleSaveClick}
            className="w-full space-y-2.5 border-t border-border pt-4"
          >
            <Label htmlFor="qr-save-title" className="text-xs font-medium">
              Save QR to workspace
            </Label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id="qr-save-title"
                placeholder="QR name (e.g. Event Flyer)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
              />
              {folders.length > 0 && (
                <NativeSelect
                  aria-label="Assign folder"
                  value={folderId}
                  onChange={(e) => setFolderId(e.target.value)}
                  className="sm:w-36"
                >
                  <option value="">No folder</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </NativeSelect>
              )}
              <Button type="submit" size="sm" disabled={saving || !computedValue} className="shrink-0">
                <Bookmark className="size-3.5" />
                {saving ? "Saving..." : "Save"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
