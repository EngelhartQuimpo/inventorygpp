import Link from 'next/link'

function Navbar() {
  return (
        <nav aria-label="Main navigation" className="mx-auto flex w-[min(100%,780px)] items-center justify-between rounded-[18px] border border-white/10 bg-[#191720]/85 p-2 pl-3 shadow-lg shadow-black/10 backdrop-blur-md sm:pl-4">
            <Link href="#home" className="flex min-w-0 items-center gap-2.5">
                <img src="/gpp.png" alt="" className="size-9 shrink-0 object-contain" />
                <span className="truncate text-sm font-semibold text-white sm:text-base">GPP Powers Gadgetshop</span>
            </Link>

            <div className="ml-3 flex shrink-0 items-center gap-3 sm:gap-7">
                <Link href="#shop" className="hidden text-sm font-medium text-white/60 transition-colors hover:text-white sm:block">
                    Shop
                </Link>
                <Link href="#about" className="hidden text-sm font-medium text-white/60 transition-colors hover:text-white sm:block">
                    About
                </Link>
                <Link href="/login" className="inline-flex h-10 items-center justify-center rounded-xl bg-white px-5 text-sm font-semibold text-[#15131a] transition-colors hover:bg-white/90">
                    Sign In
                </Link>
            </div>
    </nav>
  )
}

export default Navbar