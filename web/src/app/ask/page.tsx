"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Chat } from "@/components/Chat";
import { SectionTitle } from "@/components/ui";
import { ChatSkeleton } from "@/components/Skeleton";

function AskInner() {
  const sp = useSearchParams();
  const n = Number(sp.get("machine"));
  const id = Number.isInteger(n) && n > 0 ? n : undefined;
  return <Chat key={id ?? "none"} initialMachine={id} />;
}

export default function AskPage() {
  return (
    <div className="mx-auto max-w-3xl pt-4">
      <SectionTitle sub="Answers come from the maintenance manual and this machine's repair history, with the page they came from.">
        Ask Vigil
      </SectionTitle>
      <Suspense fallback={<ChatSkeleton />}>
        <AskInner />
      </Suspense>
    </div>
  );
}
