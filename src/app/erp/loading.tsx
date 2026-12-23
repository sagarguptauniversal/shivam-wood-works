export default function ErpLoading() {
  return (
    <div className="min-h-screen bg-[#F5F5F4] p-4 md:p-6">
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="h-12 w-48 animate-pulse rounded-2xl bg-stone-200/80" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-white shadow-card" />
          ))}
        </div>
        <div className="h-44 animate-pulse rounded-2xl bg-white shadow-card" />
      </div>
    </div>
  );
}
