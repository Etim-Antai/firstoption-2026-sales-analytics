import React, { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Building2,
  Users,
  Package,
  UserCheck,
  ReceiptText,
  Target,
  UploadCloud,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  SunMedium,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { GlobalFilters } from "./GlobalFilters";

const NAV_ITEMS = [
  { to: "/", label: "Executive Overview", icon: LayoutDashboard, exact: true },
  { to: "/branches", label: "Branch Performance", icon: Building2 },
  { to: "/salespersons", label: "Salesperson Performance", icon: Users },
  { to: "/products", label: "Product Analysis", icon: Package },
  { to: "/customers", label: "Customer Analysis", icon: UserCheck },
  { to: "/transactions", label: "Sales Transactions", icon: ReceiptText },
  { to: "/targets", label: "Target Monitoring", icon: Target },
];

const OPS_ITEMS = [
  { to: "/upload", label: "Data Upload & Audit", icon: UploadCloud, roles: ["admin", "manager", "analyst"] },
  { to: "/admin/users", label: "User Management", icon: ShieldCheck, roles: ["admin"] },
];

const PAGE_TITLES: Record<string, { title: string; desc: string }> = {
  "/": { title: "Executive Overview", desc: "Real-time revenue, growth trends and business performance KPIs" },
  "/branches": { title: "Branch Performance", desc: "Compare Lagos, Abuja, Ibadan and Port Harcourt contributions" },
  "/salespersons": { title: "Salesperson Performance", desc: "Individual rankings, customer acquisition and target achievement" },
  "/products": { title: "Product Analysis", desc: "Top-selling solar equipment, category mix and volume drivers" },
  "/customers": { title: "Customer Analysis", desc: "New vs returning retention, segments and key accounts" },
  "/transactions": { title: "Sales Transactions", desc: "Searchable invoice ledger with CSV and Excel export" },
  "/targets": { title: "Target Monitoring", desc: "Monthly branch and salesperson targets versus actual sales" },
  "/upload": { title: "Data Upload & Quality Audit", desc: "Import daily CSV/Excel sales sheets and review flagged records" },
  "/admin/users": { title: "User Management", desc: "Manage role-based access and branch permissions" },
};

export const Layout: React.FC = () => {
  const { user, logout, hasRole } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const pageInfo = PAGE_TITLES[location.pathname] || PAGE_TITLES["/"];
  const showFilters = !["/upload", "/admin/users", "/targets"].includes(location.pathname);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-navy-900 text-white">
      {/* Brand header */}
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1 shadow-sm">
            <img src="/logo.png" alt="FirstOption" className="h-full w-full object-contain" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-extrabold tracking-wide text-white">FIRSTOPTION</div>
            <div className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-widest text-topaz-300">
              <SunMedium className="h-3 w-3" />
              Sales Intelligence
            </div>
          </div>
        </div>
        <button
          type="button"
          className="rounded-lg p-1 text-white/70 hover:bg-white/10 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Main Nav */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        <div className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-white/40">
          Analytics Modules
        </div>
        {NAV_ITEMS.map(({ to, label, icon: Icon, exact }) => (
          <NavLink
            key={to}
            to={to}
            end={exact}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? "bg-topaz-500 text-white shadow-sm"
                  : "text-white/75 hover:bg-white/10 hover:text-white"
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{label}</span>
          </NavLink>
        ))}

        {OPS_ITEMS.some((i) => hasRole(...i.roles)) && (
          <>
            <div className="px-3 pb-1.5 pt-5 text-[10px] font-bold uppercase tracking-widest text-white/40">
              Data & Administration
            </div>
            {OPS_ITEMS.filter((i) => hasRole(...i.roles)).map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? "bg-topaz-500 text-white shadow-sm"
                      : "text-white/75 hover:bg-white/10 hover:text-white"
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{label}</span>
              </NavLink>
            ))}
          </>
        )}
      </nav>

      {/* User footer */}
      <div className="border-t border-white/10 p-4">
        <div className="mb-3 flex items-center gap-3 rounded-lg bg-white/5 px-3 py-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-topaz-500 text-xs font-bold uppercase text-white">
            {user?.full_name?.[0] || "U"}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-white">{user?.full_name}</div>
            <div className="flex items-center gap-1.5 text-[11px] capitalize text-topaz-200">
              <span>{user?.role}</span>
              {user?.branch_scope && (
                <span className="rounded bg-white/15 px-1.5 py-0.2 text-[10px] text-white">
                  {user.branch_scope}
                </span>
              )}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 py-2 text-xs font-semibold text-white/80 transition hover:bg-white/10 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F4F6FA]">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
          <div className="relative h-full w-64 shadow-2xl">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 py-3.5 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-extrabold tracking-tight text-navy-900">
                {pageInfo.title}
              </h1>
              <p className="hidden truncate text-xs text-slate-500 sm:block">{pageInfo.desc}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden rounded-full border border-topaz-200 bg-topaz-50 px-3 py-1 text-[11px] font-semibold text-topaz-700 md:inline-flex">
              FirstOption Solar Energy
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1600px] flex-1 p-4 sm:p-6">
          {showFilters && <GlobalFilters />}
          <Outlet />
        </main>

        <footer className="border-t border-slate-200/70 bg-white px-6 py-3 text-center text-[11px] text-slate-400">
          FirstOption Solar Energy Company &bull; Sales Intelligence Platform &bull; Currency: Nigerian Naira (₦)
        </footer>
      </div>
    </div>
  );
};
