'use client'

import DotField from './DotField'
import Navbar from './layout/navbar'

export default function Hero() {
  return (
    <main id="home" className="relative isolate flex min-h-svh flex-col overflow-hidden bg-[#100e16] text-white">
      <div className="pointer-events-none absolute inset-0 z-0">
        <DotField
          dotRadius={3}
          dotSpacing={22}
          cursorRadius={360}
          bulgeStrength={34}
          gradientFrom="rgba(245, 198, 74, 0.88)"
          gradientTo="rgba(184, 134, 11, 0.78)"
          glowColor="#5c4416"
        />
      </div>

      <div className="relative z-10 w-full px-4 pt-6 sm:px-8 sm:pt-8">
        <Navbar />
      </div>

      <section className="relative z-10 flex flex-1 items-center justify-center px-5 py-20 text-center sm:px-8">
        <div id="shop" className="w-full max-w-4xl">
          <div className="mx-auto mb-8 inline-flex items-center gap-3 rounded-full border border-white/10 bg-[#17151d]/80 p-1.5 pr-4 text-sm font-semibold text-white/65 backdrop-blur-sm">
            <span className="rounded-full bg-amber-300 px-4 py-1.5 text-xs font-bold uppercase text-[#17151d]">GPP</span>
            <span>Inventory management</span>
          </div>
          <h1 className="text-balance text-4xl font-bold leading-[1.08] sm:text-6xl lg:text-7xl">
            GPP Power Gadgetshop Inventory System
          </h1>
          <p id="about" className="mx-auto mt-5 max-w-xl text-pretty text-base leading-7 text-white/60 sm:text-lg">
            This website is dedicated solely to managing GPP Power Gadgetshop inventory.
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <a href="/login" className="inline-flex h-14 items-center justify-center rounded-2xl bg-amber-300 px-7 text-base font-semibold text-[#15131a] transition-colors hover:bg-amber-200">
              Manage inventory
            </a>
            <a href="#about" className="inline-flex h-14 items-center justify-center rounded-2xl border border-white/10 bg-[#191720]/85 px-7 text-base font-semibold text-white/70 transition-colors hover:text-white">
              About the system
            </a>
          </div>
        </div>
      </section>
    </main>
  )
}
