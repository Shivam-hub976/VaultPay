import { Link } from "react-router";
import { ShieldCheck, LogOut, Building2 } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";

export default function Navbar() {
  const { user, logout } = useAuth();

  const homePath = user?.role === "admin" ? "/admin" : "/dashboard";

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-900 text-white">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
        <Link
          to={homePath}
          className="flex items-center gap-2.5 text-white no-underline hover:opacity-95"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-800 ring-1 ring-slate-700">
            <ShieldCheck className="h-5 w-5 text-sky-400" aria-hidden="true" />
          </span>
          <div>
            <span className="block text-base font-bold leading-tight tracking-tight">
              VaultPay
            </span>
            <span className="block text-xs text-slate-300">
              Nexus Corporate Services
            </span>
          </div>
        </Link>

        {user && (
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold leading-tight text-white">
                {user.name}
              </p>
              <p className="mt-0.5 flex items-center justify-end gap-1.5 text-xs text-slate-300">
                <Building2
                  className="h-3.5 w-3.5 text-slate-400"
                  aria-hidden="true"
                />
                <span>{user.companyName || user.email}</span>
              </p>
            </div>

            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide ${
                user.role === "admin"
                  ? "border border-sky-400/40 bg-sky-500/15 text-sky-200"
                  : "border border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
              }`}
            >
              {user.role === "admin" ? "CFO Admin" : "Client"}
            </span>

            <button
              type="button"
              onClick={logout}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 transition hover:bg-slate-700 sm:text-sm"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden xs:inline sm:inline">Sign Out</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
