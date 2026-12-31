export default function PortalLoading() {
  return (
    <div className="min-h-screen flex bg-[#f4f7f5] animate-pulse">
      <div className="hidden lg:block w-64 shrink-0 bg-[#0b3d2e] p-5 space-y-4">
        <div className="h-10 rounded-xl bg-white/10" />
        <div className="h-14 rounded-xl bg-white/10" />
        <div className="space-y-2 pt-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-9 rounded-xl bg-white/10" />
          ))}
        </div>
      </div>
      <div className="flex-1 flex flex-col">
        <div className="h-16 bg-white border-b border-[#dde5e1] px-6 flex items-center justify-between">
          <div className="h-5 w-48 rounded-lg bg-[#e7f3ee]" />
          <div className="h-8 w-28 rounded-lg bg-[#e7f3ee]" />
        </div>
        <div className="p-6 lg:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-28 rounded-2xl bg-white border border-[#dde5e1]" />
            ))}
          </div>
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="h-72 rounded-2xl bg-white border border-[#dde5e1]" />
            <div className="h-72 rounded-2xl bg-white border border-[#dde5e1]" />
          </div>
        </div>
      </div>
    </div>
  );
}
