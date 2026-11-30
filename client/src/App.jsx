import { useEffect, useState } from "react";
import { ShieldCheck, RefreshCw, AlertTriangle } from "lucide-react";
import { apiRequest } from "./services/api.js";

export default function App() {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const checkApiHealth = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest("/health", {
        auth: false,
        timeoutMs: 8000,
      });
      setHealth(data);
    } catch (err) {
      setHealth(null);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkApiHealth();
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-800 bg-slate-900 text-white">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <ShieldCheck
              className="h-6 w-6 shrink-0 text-sky-400"
              aria-hidden="true"
            />
            <div>
              <p className="text-base font-bold tracking-tight leading-tight">
                VaultPay
              </p>
              <p className="text-xs text-slate-300">Nexus Corporate Services</p>
            </div>
          </div>
          <span className="inline-flex items-center rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-emerald-800">
            Zero-Trust Core
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <section
          aria-labelledby="scaffold-heading"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
        >
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1
                id="scaffold-heading"
                className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl"
              >
                VaultPay Portal Scaffold Verified
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Tailwind CSS v4, React Router, and the timeout-resilient API
                client are active.
              </p>
            </div>

            <button
              type="button"
              onClick={checkApiHealth}
              disabled={loading}
              className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              {loading ? "Checking API..." : "Re-check API"}
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {health && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  API Status
                </p>
                <p className="mt-2">
                  <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold uppercase text-emerald-800">
                    Online (200 OK)
                  </span>
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Service
                </p>
                <p className="mt-2 text-sm font-semibold text-slate-900">
                  {health.service}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:col-span-2 lg:col-span-1">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Environment
                </p>
                <p className="mt-2 font-mono text-sm font-semibold text-slate-900">
                  {health.environment}
                </p>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
