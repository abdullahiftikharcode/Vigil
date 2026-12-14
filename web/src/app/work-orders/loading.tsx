import { Busy, TitleSkeleton, WorkOrdersSkeleton } from "@/components/Skeleton";

// Shown while the work orders route itself loads; the page then keeps the same shape while data arrives.
export default function Loading() {
  return (
    <Busy label="Loading work orders" className="pt-4">
      <TitleSkeleton w="w-48" />
      <WorkOrdersSkeleton />
    </Busy>
  );
}
