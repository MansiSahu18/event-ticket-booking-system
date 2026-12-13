import type { ReactNode } from 'react'
import { Footer } from '../components/Footer.js'
import { Navbar } from '../components/Navbar.js'

export function MainLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#f7f7f3] text-[#24261f]">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  )
}
