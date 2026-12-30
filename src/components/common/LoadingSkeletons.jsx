export function ProductCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-charcoal/10 bg-white p-3">
      <div className="skeleton aspect-square w-full rounded-xl" />
      <div className="mt-4 space-y-2.5 px-1 pb-2">
        <div className="skeleton h-3 w-24" />
        <div className="skeleton h-5 w-3/4" />
        <div className="skeleton h-4 w-28" />
        <div className="mt-4 flex gap-2 pt-2">
          <div className="skeleton h-9 flex-1 rounded-full" />
          <div className="skeleton h-9 flex-1 rounded-full" />
        </div>
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 8 }) {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, idx) => (
        <ProductCardSkeleton key={idx} />
      ))}
    </div>
  );
}

export function PageLoader() {
  return (
    <div className="container-brand py-16">
      <div className="mx-auto max-w-md space-y-4 text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-charcoal/15 border-t-copper" />
        <p className="text-sm text-charcoal/60">Loading...</p>
      </div>
    </div>
  );
}
