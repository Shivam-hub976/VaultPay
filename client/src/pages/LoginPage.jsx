import { useState } from "react";
import { Navigate, useNavigate } from "react-router";
import {
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

export default function LoginPage() {
  const { user, isAuthenticated, login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState("login"); // 'login' | 'register'
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const [formData, setFormData] = useState({
    name: "",
    companyName: "",
    email: "",
    password: "",
  });

  if (isAuthenticated && user) {
    return (
      <Navigate to={user.role === "admin" ? "/admin" : "/dashboard"} replace />
    );
  }

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    setServerError("");
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setFieldErrors({});
    setServerError("");
    setShowPassword(false);
  };

  const validateForm = () => {
    const errors = {};
    const trimmedEmail = formData.email.trim();
    const trimmedName = formData.name.trim();
    const trimmedCompany = formData.companyName.trim();

    if (mode === "register") {
      if (!trimmedName || trimmedName.length < 2) {
        errors.name = "Please enter your full name (at least 2 characters).";
      }
      if (!trimmedCompany || trimmedCompany.length < 2) {
        errors.companyName = "Please enter your company or organization name.";
      }
    }

    if (!trimmedEmail) {
      errors.email = "Work email address is required.";
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = "Please enter a valid email address.";
    }

    if (!formData.password) {
      errors.password = "Password is required.";
    } else if (mode === "register") {
      if (formData.password.length < 8) {
        errors.password = "Password must be at least 8 characters.";
      } else if (
        !/[A-Z]/.test(formData.password) ||
        !/[a-z]/.test(formData.password) ||
        !/[0-9]/.test(formData.password)
      ) {
        errors.password =
          "Include at least 1 uppercase letter, 1 lowercase letter, and 1 number.";
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError("");

    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const authenticatedUser =
        mode === "login"
          ? await login({
              email: formData.email.trim().toLowerCase(),
              password: formData.password,
            })
          : await register({
              name: formData.name.trim(),
              companyName: formData.companyName.trim(),
              email: formData.email.trim().toLowerCase(),
              password: formData.password,
            });

      navigate(authenticatedUser.role === "admin" ? "/admin" : "/dashboard", {
        replace: true,
      });
    } catch (err) {
      if (err.errors?.length) {
        const mapped = {};
        err.errors.forEach((item) => {
          if (item.field) mapped[item.field] = item.message;
        });
        setFieldErrors(mapped);
      }
      setServerError(err.message || "Authentication failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 lg:flex-row">
      {/* Left Brand Trust Panel */}
      <aside className="flex flex-col justify-between bg-slate-900 px-6 py-8 text-white sm:px-10 lg:w-[44%] lg:px-12 lg:py-14">
        <div>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800 ring-1 ring-slate-700">
              <ShieldCheck
                className="h-6 w-6 text-sky-400"
                aria-hidden="true"
              />
            </span>
            <div>
              <p className="text-lg font-bold tracking-tight">VaultPay</p>
              <p className="text-xs text-slate-300">
                Nexus Corporate Services — New York, NY
              </p>
            </div>
          </div>

          <h1 className="mt-8 text-2xl font-bold tracking-tight text-white sm:text-3xl lg:mt-12 lg:text-4xl">
            Zero-Trust Corporate Billing &amp; Instant Settlement
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-300 sm:text-base">
            Centralized B2B invoice management, instant Stripe corporate card
            payments, and automated cryptographic receipt delivery.
          </p>

          <ul className="mt-8 space-y-3 text-sm text-slate-200">
            <li className="flex items-center gap-2.5">
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-emerald-400"
                aria-hidden="true"
              />
              <span>
                Strict JWT authentication &amp; role-isolated invoice access
              </span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-emerald-400"
                aria-hidden="true"
              />
              <span>
                Server-verified Stripe Checkout &amp; HMAC webhook settlement
              </span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-emerald-400"
                aria-hidden="true"
              />
              <span>
                Automated PDF receipt generation dispatched on payment
              </span>
            </li>
          </ul>
        </div>

        <p className="mt-8 flex items-center gap-2 text-xs text-slate-400 lg:mt-0">
          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>256-bit TLS Encrypted Portal • VaultPay Financial Core</span>
        </p>
      </aside>

      {/* Right Auth Form Panel */}
      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6 lg:px-12">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div
            className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1"
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              onClick={() => switchMode("login")}
              className={`min-h-[40px] cursor-pointer rounded-lg text-sm font-semibold transition ${
                mode === "login"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              onClick={() => switchMode("register")}
              className={`min-h-[40px] cursor-pointer rounded-lg text-sm font-semibold transition ${
                mode === "register"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Client Sign Up
            </button>
          </div>

          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            {mode === "login"
              ? "Sign in to VaultPay"
              : "Create a Client Portal Account"}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {mode === "login"
              ? "Access your Nexus Corporate Services billing dashboard."
              : "Register your corporate email to view and settle Nexus invoices."}
          </p>

          {serverError && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm font-medium text-red-800"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            {mode === "register" && (
              <>
                <div>
                  <label
                    htmlFor="name"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Full Name
                  </label>
                  <input
                    id="name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="e.g., Marcus Vance"
                    className={`mt-1.5 block w-full min-h-[42px] rounded-lg border px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none ${
                      fieldErrors.name ? "border-red-500" : "border-slate-300"
                    }`}
                  />
                  {fieldErrors.name && (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      {fieldErrors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="companyName"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Company Name
                  </label>
                  <input
                    id="companyName"
                    name="companyName"
                    type="text"
                    autoComplete="organization"
                    value={formData.companyName}
                    onChange={handleChange}
                    placeholder="e.g., Apex Logistics LLC"
                    className={`mt-1.5 block w-full min-h-[42px] rounded-lg border px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none ${
                      fieldErrors.companyName
                        ? "border-red-500"
                        : "border-slate-300"
                    }`}
                  />
                  {fieldErrors.companyName && (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      {fieldErrors.companyName}
                    </p>
                  )}
                </div>
              </>
            )}

            <div>
              <label
                htmlFor="email"
                className="block text-sm font-semibold text-slate-800"
              >
                Work Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="name@company.com"
                className={`mt-1.5 block w-full min-h-[42px] rounded-lg border px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none ${
                  fieldErrors.email ? "border-red-500" : "border-slate-300"
                }`}
              />
              {fieldErrors.email && (
                <p className="mt-1 text-xs font-medium text-red-700">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-semibold text-slate-800"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  value={formData.password}
                  onChange={handleChange}
                  placeholder={
                    mode === "login"
                      ? "Enter your password"
                      : "Min 8 chars, A-z & 0-9"
                  }
                  className={`block w-full min-h-[42px] rounded-lg border py-2 pr-11 pl-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none ${
                    fieldErrors.password ? "border-red-500" : "border-slate-300"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute top-1/2 right-2.5 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="mt-1 text-xs font-medium text-red-700">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  <span>
                    {mode === "login" ? "Signing in..." : "Creating account..."}
                  </span>
                </>
              ) : (
                <span>
                  {mode === "login"
                    ? "Sign In Securely"
                    : "Register Client Account"}
                </span>
              )}
            </button>
          </form>

          {mode === "register" && (
            <p className="mt-4 text-center text-xs text-slate-500">
              New accounts are provisioned with standard Client permissions.
              Admin access is provisioned internally by Nexus IT.
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
