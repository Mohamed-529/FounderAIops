/**
 * Obsidian & Warm Alabaster Editorial Shimmer Skeleton Loaders.
 * Uses pure GPU `translateX` shimmer sweep (zero layout thrash, honors prefers-reduced-motion).
 */
function ShimmerBlock({
  className = "",
  dark = false,
}: {
  className?: string;
  dark?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={`skeleton-shimmer relative overflow-hidden rounded-xl ${
        dark ? "bg-white/[0.07]" : "bg-[#E9E6DC]"
      } ${className}`}
    />
  );
}

/**
 * Full-page boot / reload skeleton for the Home & initial Workspace shell.
 */
export function HomeReloadSkeleton() {
  return (
    <div className="space-y-12 pb-16" aria-busy="true" aria-label="Loading FounderOps AI">
      {/* Obsidian Hero Skeleton */}
      <div className="overflow-hidden rounded-3xl border border-[#232734] bg-[#0B0D12] p-7 shadow-xl md:p-10">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center lg:gap-10">
          <div className="space-y-5 lg:col-span-7">
            <ShimmerBlock dark className="h-6 w-56 rounded-full" />
            <div className="space-y-3">
              <ShimmerBlock dark className="h-12 w-4/5" />
              <ShimmerBlock dark className="h-12 w-3/4" />
            </div>
            <div className="space-y-2">
              <ShimmerBlock dark className="h-3.5 w-full max-w-lg" />
              <ShimmerBlock dark className="h-3.5 w-5/6 max-w-md" />
            </div>
            <div className="grid gap-2 rounded-2xl border border-[#232734] bg-[#12151E] p-2.5 sm:grid-cols-12">
              <ShimmerBlock dark className="h-10 sm:col-span-4" />
              <ShimmerBlock dark className="h-10 sm:col-span-4" />
              <ShimmerBlock dark className="h-10 bg-amber-500/25 sm:col-span-4" />
            </div>
            <div className="flex items-center gap-5 pt-1">
              <ShimmerBlock dark className="h-4 w-36" />
              <ShimmerBlock dark className="h-4 w-20" />
              <ShimmerBlock dark className="h-4 w-24" />
              <ShimmerBlock dark className="h-4 w-24" />
            </div>
          </div>

          <div className="lg:col-span-5">
            <ShimmerBlock dark className="h-[340px] w-full rounded-2xl border border-white/10" />
          </div>
        </div>
      </div>

      {/* 7-Stage Pipeline Track Skeleton */}
      <div className="space-y-5">
        <div className="space-y-2 border-b border-[#E2E0D8] pb-4">
          <ShimmerBlock className="h-3 w-36" />
          <ShimmerBlock className="h-8 w-2/3 max-w-xl" />
        </div>
        <div className="grid grid-cols-4 gap-2 rounded-2xl border border-[#E2E0D8] bg-white p-3 lg:grid-cols-8">
          {Array.from({ length: 8 }).map((_, i) => (
            <ShimmerBlock key={i} className="h-14" />
          ))}
        </div>
        <div className="rounded-2xl border border-[#E2E0D8] bg-white p-6">
          <ShimmerBlock className="h-6 w-56" />
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <ShimmerBlock className="h-16" />
            <ShimmerBlock className="h-16" />
            <ShimmerBlock className="h-16" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Workspace Mission Skeleton shown when loading/switching a mission.
 */
export function WorkspaceMissionSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading mission workspace">
      {/* Obsidian Progress Rail Skeleton */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#232734] bg-[#0B0D12] px-4 py-3">
        <div className="flex flex-1 items-center gap-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <ShimmerBlock key={i} dark className="h-5 w-14 rounded-full" />
          ))}
        </div>
        <ShimmerBlock dark className="h-6 w-28 rounded-full" />
      </div>

      {/* Tab Bar Skeleton */}
      <div className="flex items-center justify-between border-b border-[#E2E0D8] pb-2.5">
        <div className="flex items-center gap-3">
          <ShimmerBlock className="h-5 w-24" />
          <ShimmerBlock className="h-5 w-24" />
          <ShimmerBlock className="h-5 w-28" />
          <ShimmerBlock className="h-5 w-24" />
        </div>
        <div className="flex items-center gap-2">
          <ShimmerBlock className="h-7 w-24" />
          <ShimmerBlock className="h-7 w-24" />
        </div>
      </div>

      {/* 2-Pane Master-Detail Skeleton */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-2.5 lg:col-span-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-2xl border border-[#E2E0D8] bg-white p-4 space-y-2">
              <ShimmerBlock className="h-4 w-3/4" />
              <ShimmerBlock className="h-3 w-1/2" />
              <div className="flex gap-1.5 pt-1">
                <ShimmerBlock className="h-4 w-12 rounded-md" />
                <ShimmerBlock className="h-4 w-16 rounded-md" />
              </div>
            </div>
          ))}
        </div>
        <div className="rounded-2xl border border-[#E2E0D8] bg-white p-6 space-y-4 lg:col-span-8">
          <div className="flex items-center justify-between border-b border-[#E2E0D8] pb-4">
            <div className="space-y-2 w-2/3">
              <ShimmerBlock className="h-3 w-40" />
              <ShimmerBlock className="h-6 w-full" />
            </div>
            <ShimmerBlock className="h-9 w-28" />
          </div>
          <div className="rounded-2xl border border-[#E2E0D8] bg-[#FAF9F5] p-6 space-y-3">
            <ShimmerBlock className="h-3.5 w-full" />
            <ShimmerBlock className="h-3.5 w-11/12" />
            <ShimmerBlock className="h-3.5 w-5/6" />
            <ShimmerBlock className="h-3.5 w-full" />
            <ShimmerBlock className="h-3.5 w-2/3" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Website Scanner Live Matrix Skeleton shown while scanning live websites.
 */
export function ScannerMatrixSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#E2E0D8] bg-white shadow-2xs" aria-busy="true">
      <div className="flex items-center justify-between bg-[#0B0D12] px-5 py-3.5">
        <div className="space-y-1.5">
          <ShimmerBlock dark className="h-3.5 w-44" />
          <ShimmerBlock dark className="h-2.5 w-64" />
        </div>
        <ShimmerBlock dark className="h-4 w-24 rounded-full" />
      </div>
      <div className="divide-y divide-[#ECEAE2] p-4 space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="grid grid-cols-5 items-center gap-4 pt-3 first:pt-0">
            <div className="space-y-1.5">
              <ShimmerBlock className="h-3.5 w-28" />
              <ShimmerBlock className="h-2.5 w-20" />
            </div>
            <ShimmerBlock className="h-5 w-16 rounded-full" />
            <ShimmerBlock className="h-5 w-24 rounded-full" />
            <ShimmerBlock className="h-5 w-32 rounded-full" />
            <ShimmerBlock className="h-5 w-20 rounded-md" />
          </div>
        ))}
      </div>
    </div>
  );
}
