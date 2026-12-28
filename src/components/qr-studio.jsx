"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Download, Image as ImageIcon, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/select";

export function QrCodeDisplay({
  value,
  size = 200,
  fgColor = "#000000",
  bgColor = "#ffffff",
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

    const render = async () => {
      try {
        setError("");
        const canvas = canvasRef.current;
        if (canvas) {
          await QRCode.toCanvas(canvas, target, {
            width: size,
            margin: 2,
            errorCorrectionLevel: logoUrl ? "H" : errorCorrectionLevel,
            color: {
              dark: fgColor || "#000000",
              light: bgColor || "#ffffff",
            },
          });

          if (logoUrl && active) {
            const ctx = canvas.getContext("2d");
            const img = new window.Image();
            img.crossOrigin = "anonymous";
            img.onload = () => {
              const logoSize = Math.floor(size * 0.2);
              const x = Math.floor((size - logoSize) / 2);
              const y = Math.floor((size - logoSize) / 2);
              const pad = 4;
              ctx.fillStyle = bgColor || "#ffffff";
              ctx.fillRect(x - pad, y - pad, logoSize + pad * 2, logoSize + pad * 2);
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
            dark: fgColor || "#000000",
            light: bgColor || "#ffffff",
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
  }, [value, size, fgColor, bgColor, errorCorrectionLevel, logoUrl]);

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
        className="flex flex-col items-center rounded-xl border border-border p-3 shadow-xs"
        style={{ backgroundColor: bgColor || "#ffffff" }}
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

export function QrStudio({ initialUrl = "", isAuthenticated = false }) {
  const [url, setUrl] = useState(initialUrl || "");
  const [fgColor, setFgColor] = useState("#000000");
  const [bgColor, setBgColor] = useState("#ffffff");
  const [ecc, setEcc] = useState("M");
  const [size, setSize] = useState(240);
  const [frameText, setFrameText] = useState("");
  const [logoUrl, setLogoUrl] = useState("");

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 300 * 1024) {
      alert("Please choose an image smaller than 300 KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setLogoUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-xs lg:col-span-3">
        <div className="space-y-2">
          <Label htmlFor="qr-url">Destination URL or text</Label>
          <Input
            id="qr-url"
            type="url"
            placeholder="https://example.com"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            Generated client-side in your browser — download instantly as PNG or SVG.
          </p>
        </div>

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
              Custom Colors, Frame & Logo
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
                    className="h-10 w-12 cursor-pointer border border-input bg-transparent p-0.5"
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
                <Label htmlFor="qr-bg">Background Color</Label>
                <div className="flex items-center gap-2">
                  <input
                    id="qr-bg"
                    type="color"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    disabled={!isAuthenticated}
                    className="h-10 w-12 cursor-pointer border border-input bg-transparent p-0.5"
                  />
                  <Input
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    disabled={!isAuthenticated}
                    className="font-mono"
                  />
                </div>
              </div>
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

            <div className="space-y-2">
              <Label htmlFor="qr-logo">Center Logo (optional, PNG/SVG/JPG)</Label>
              <div className="flex items-center gap-2">
                <label className="inline-flex h-10 cursor-pointer items-center gap-2 border border-input px-3 text-xs font-medium transition-colors hover:bg-muted">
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

      <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card p-6 shadow-xs lg:col-span-2">
        {url.trim() ? (
          <QrCodeDisplay
            value={url.trim()}
            size={Math.min(size, 280)}
            fgColor={isAuthenticated ? fgColor : "#000000"}
            bgColor={isAuthenticated ? bgColor : "#ffffff"}
            errorCorrectionLevel={ecc}
            logoUrl={isAuthenticated ? logoUrl : ""}
            frameText={isAuthenticated ? frameText : ""}
            filename="sqrlnk-qr"
          />
        ) : (
          <div className="flex h-60 w-full flex-col items-center justify-center border border-dashed border-border p-6 text-center">
            <p className="text-sm font-medium text-foreground">
              Enter a URL to generate QR
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Your QR code will render live right here.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
