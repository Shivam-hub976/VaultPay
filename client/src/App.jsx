import { lazy, Suspense, useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router";
import { Loader2 } from "lucide-react";
import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";

const LoginPage = lazy(() => import("./pages/LoginPage.jsx"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard.jsx"));
const ClientDashboard = lazy(() => import("./pages/ClientDashboard.jsx"));
const PaymentStatusPage = lazy(() => import("./pages/PaymentStatusPage.jsx"));

const ROUTE_TITLES = {
  "/login": "Sign In | VaultPay — Nexus Corporate Services",
  "/admin": "Admin Command | VaultPay — Nexus Corporate Services",
  "/dashboard": "Client Billing Portal | VaultPay — Nexus Corporate Services",
  "/payment/success": "Payment Confirmed | VaultPay",
  "/payment/cancel": "Payment Cancelled | VaultPay",
};

function DocumentTitleSync() {
  const { pathname } = useLocation();

  useEffect(() => {
    document.title =
      ROUTE_TITLES[pathname] || "VaultPay | Nexus Corporate Services";
  }, [pathname]);

  return null;
}

function PageFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
        <Loader2
          className="h-5 w-5 animate-spin text-blue-700"
          aria-hidden="true"
        />
        <span className="text-sm font-medium text-slate-700">
          Loading VaultPay...
        </span>
      </div>
    </div>
  );
}

function RootRedirect() {
  const { user, loading, isAuthenticated } = useAuth();

  if (loading) return <PageFallback />;
  if (!isAuthenticated || !user) return <Navigate to="/login" replace />;

  return (
    <Navigate to={user.role === "admin" ? "/admin" : "/dashboard"} replace />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <DocumentTitleSync />
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/login" element={<LoginPage />} />

            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dashboard"
              element={
                <ProtectedRoute allowedRoles={["client"]}>
                  <ClientDashboard />
                </ProtectedRoute>
              }
            />

            <Route
              path="/payment/success"
              element={
                <ProtectedRoute allowedRoles={["client", "admin"]}>
                  <PaymentStatusPage status="success" />
                </ProtectedRoute>
              }
            />

            <Route
              path="/payment/cancel"
              element={
                <ProtectedRoute allowedRoles={["client", "admin"]}>
                  <PaymentStatusPage status="cancel" />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </ErrorBoundary>
  );
}
