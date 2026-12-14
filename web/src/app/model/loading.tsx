import { Busy, ModelMetricsSkeleton, ScorePanelSkeleton, TitleSkeleton } from "@/components/Skeleton";

export default function Loading() {
  return (
    <Busy label="Loading model accuracy" className="flex flex-col gap-8 pt-4">
      <div>
        <TitleSkeleton w="w-64" />
        <ModelMetricsSkeleton />
      </div>
      <ScorePanelSkeleton />
    </Busy>
  );
}
