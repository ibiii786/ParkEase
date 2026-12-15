import { Bone, LoadingBar } from "@/components/Skeleton";

export default function Loading() {
  return (
    <div>
      <LoadingBar label="Opening bay map" />
      <div className="flex items-center gap-4">
        <Bone className="h-14 w-14" />
        <div className="space-y-2">
          <Bone className="h-8 w-72" />
          <Bone className="h-4 w-48" />
        </div>
      </div>
      <Bone className="mt-6 h-24 rounded-3xl" />
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="asphalt grid h-96 place-items-center rounded-3xl">
          <div className="flex gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <span key={i} className="h-20 w-12 animate-pulse rounded border-x-2 border-t-2 border-white/30" style={{ animationDelay: `${i * 120}ms` }} />
            ))}
          </div>
        </div>
        <Bone className="h-72 rounded-3xl" />
      </div>
    </div>
  );
}
