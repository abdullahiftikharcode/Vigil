import { Busy, SettingsSkeleton, TitleSkeleton } from "@/components/Skeleton";

export default function Loading() {
  return (
    <Busy label="Loading settings" className="pt-4">
      <TitleSkeleton w="w-64" sub={2} />
      <SettingsSkeleton />
    </Busy>
  );
}
