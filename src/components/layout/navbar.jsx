import Link from 'next/link'
import { LogIn } from 'lucide-react'

function Navbar() {
  return (
        <nav aria-label="Main navigation" className="home-navbar mx-auto flex w-full items-center justify-between px-0 py-1">
            <Link href="#home" className="home-brand flex min-w-0 items-center">
                <span aria-label="GPP" className="home-brand-name">J H M</span>
            </Link>
            <div className="ml-3 flex shrink-0 items-center">
                <Link href="/login" className="home-sign-in inline-flex h-10 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors">
                    <LogIn size={16} aria-hidden="true" />
                    Sign In
                </Link>
            </div>
    </nav>
  )
}

export default Navbar