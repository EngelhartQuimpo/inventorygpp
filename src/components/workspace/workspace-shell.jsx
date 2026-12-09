"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Bell, Boxes, ChartNoAxesColumn, ChevronLeft, ChevronRight,
  LayoutDashboard, LogOut, Menu, PackagePlus, Settings, ShoppingCart,
  TrendingDown, Users, X,
} from "lucide-react";
import { SignOutControl } from "./workspace-tools";

const mainLinks = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/inventory", label: "Inventory", icon: Boxes },
  { href: "/sales", label: "Sales", icon: ShoppingCart },
  { href: "/stock-movements", label: "Stock Movements", icon: TrendingDown },
  { href: "/reorder-alerts", label: "Reorder Alerts", icon: Bell },
  { href: "/products", label: "Manage Products", icon: PackagePlus },
  { href: "/reports", label: "Reports", icon: ChartNoAxesColumn },
  { href: "/settings", label: "Settings", icon: Settings },
];

export default function WorkspaceShell({ children, user, authConfigured, reorderCount = 0 }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const homeHref = "/dashboard";
  const roleLinks = mainLinks.filter((link) => {
    if (user.role === "staff" && link.href === "/reports") return false;
    return true;
  });
  const links = user.role === "admin" ? [...roleLinks, { href: "/users", label: "User Management", icon: Users }] : roleLinks;

  return (
    <div className="workspace-frame">
      {mobileOpen ? <button className="sidebar-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} /> : null}
      <aside className={`workspace-sidebar ${collapsed ? "is-collapsed" : ""} ${mobileOpen ? "is-mobile-open" : ""}`}>
        <Link className="workspace-brand" href={homeHref} onClick={() => setMobileOpen(false)}>
          <img src="/gpp.png" alt="" />
          <span>GPP Power Gadgetshop</span>
          {mobileOpen ? <button type="button" className="sidebar-close" aria-label="Close navigation" onClick={(event) => { event.preventDefault(); setMobileOpen(false); }}><X size={17} /></button> : null}
        </Link>
        <nav className="workspace-nav" aria-label="Inventory navigation">
          {links.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href === "/products" && pathname === "/products/new");
            return (
              <Link key={href} href={href} title={collapsed ? label : undefined} aria-current={active ? "page" : undefined} className={`workspace-nav-link ${active ? "is-active" : ""}`} onClick={() => setMobileOpen(false)}>
                <Icon size={17} strokeWidth={1.7} />
                <span>{label}</span>
                {href === "/reorder-alerts" && reorderCount > 0
                  ? <b className="sidebar-notification" aria-label={`${reorderCount} pending reorder alerts`}>{reorderCount > 99 ? "99+" : reorderCount}</b>
                  : null}
              </Link>
            );
          })}
        </nav>
        <div className="workspace-sidebar-bottom">
          <div className="workspace-user">
            <div className="user-avatar">{user.name.slice(0, 1).toUpperCase()}</div>
            <div className="workspace-user-copy"><strong>{user.name}</strong><span>{user.role === "admin" ? "System Admin" : user.role}</span></div>
          </div>
          <SignOutControl configured={authConfigured} />
          <button type="button" className="workspace-collapse" onClick={() => setCollapsed((value) => !value)}>
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            <span>{collapsed ? "Expand" : "Collapse"}</span>
          </button>
        </div>
      </aside>
      <div className="workspace-main">
        <header className="workspace-mobile-header">
          <button type="button" className="icon-button" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu size={20} /></button>
          <Link href={homeHref}><img src="/gpp.png" alt="" /> GPP Inventory</Link>
        </header>
        {children}
      </div>
    </div>
  );
}