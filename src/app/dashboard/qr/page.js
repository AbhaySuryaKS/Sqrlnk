"use client";

import { useRouter } from "next/navigation";
import { SavedQrList } from "@/components/saved-qr-list";

export default function DashboardQrPage() {
  const router = useRouter();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          QR Codes
        </h1>
        <p className="text-sm text-muted-foreground">
          Saved custom QR codes from your account.
        </p>
      </div>

      <SavedQrList
        title="Saved QR Codes"
        showCreateButton={true}
        onLoadIntoStudio={() => router.push("/qr")}
      />
    </div>
  );
}
