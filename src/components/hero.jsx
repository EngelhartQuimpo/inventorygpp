'use client'

import Navbar from './layout/navbar'

const phoneBrands = [
  { name: 'iPhone', className: 'brand-iphone' },
  { name: 'Xiaomi', className: 'brand-xiaomi' },
  { name: 'TECNO', className: 'brand-tecno' },
  { name: 'Samsung', className: 'brand-samsung' },
  { name: 'Lenovo', className: 'brand-lenovo' },
]

export default function Hero() {
  return (
    <main id="home" className="home-hero relative isolate flex min-h-svh flex-col overflow-hidden">
      <div className="hero-space-glow" aria-hidden="true" />
      <div className="hero-planet" aria-hidden="true" />
      <div className="hero-stars" aria-hidden="true" />

      <div className="relative z-10 w-full px-5 pt-5 sm:px-8 sm:pt-6">
        <Navbar />
      </div>

      <section className="relative z-10 flex flex-1 items-center justify-center px-5 py-20 text-center sm:px-8">
        <div id="shop" className="w-full max-w-6xl">
          <img src="/gpp.png" alt="GPP Power Gadgetshop" className="home-title-logo mx-auto mb-5" />
          <h1 className="text-balance font-serif text-4xl font-normal leading-[1.08] tracking-tight sm:text-6xl lg:text-7xl">
            GPP Power Gadgetshop
            <br />
            Inventory System
          </h1>
          <p id="about" className="home-description mx-auto mt-5 max-w-xl text-pretty text-base leading-7 sm:text-lg">
            This website is dedicated solely to managing GPP Power Gadgetshop inventory.
          </p>
          <figure className="home-dashboard-preview mx-auto mt-8">
            <img
              src="/gpp-dashboard-preview.png"
              alt="GPP inventory system dashboard preview"
              className="h-auto w-full"
            />
          </figure>
        </div>
      </section>

      <section className="phone-brand-strip relative z-10" aria-label="Supported phone brands">
        <p>Trusted phone brands in the GPP inventory</p>
        <div className="phone-brand-viewport">
          <div className="phone-brand-track">
            {[...phoneBrands, ...phoneBrands].map((brand, index) => (
              <span key={`${brand.name}-${index}`} className={brand.className}>{brand.name}</span>
            ))}
          </div>
        </div>
      </section>
    </main>
  )
}
