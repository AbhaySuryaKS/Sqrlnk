"use client";

import { ShareHistoryList } from "@/components/share-history-list";

export default function DashboardSharesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Shares
        </h1>
        <p className="text-sm text-muted-foreground">
          Active text and file shares from your account.
        </p>
      </div>

      <ShareHistoryList title="Share History" showCreateButton={true} />
    </div>
  );
}
