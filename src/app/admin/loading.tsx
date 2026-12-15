import { Bone, LoadingBar } from "@/components/Skeleton";

export default function Loading() {
  return (
    <div>
      <LoadingBar label="Loading admin" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => <Bone key={i} className="h-24 rounded-3xl" />)}
      </div>
      <Bone className="mt-6 h-72 rounded-3xl" />
    </div>
  );
}
