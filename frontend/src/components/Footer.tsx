export function Footer() {
  return (
    <footer className="mt-20 border-t border-stone-200 bg-[#f0f1ea]">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-10 text-sm text-stone-600 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5 font-bold text-stone-900">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-[#536b4c] font-serif text-lg italic font-normal text-white">
            e
          </span>
          <span>
            encore<span className="text-[#c9774e]">.</span>
          </span>
        </div>
        <p className="text-stone-600">Curated live concerts, conferences, theatre, and athletics.</p>
        <span className="text-xs text-stone-500">© {new Date().getFullYear()} Encore Ticketing</span>
      </div>
    </footer>
  )
}
