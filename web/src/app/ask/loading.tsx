import { ChatSkeleton, TitleSkeleton } from "@/components/Skeleton";

export default function Loading() {
  return (
    <div className="mx-auto max-w-3xl pt-4">
      <TitleSkeleton w="w-36" sub={2} />
      <ChatSkeleton />
    </div>
  );
}
