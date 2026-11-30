import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CreditCard,
  FileText,
  Download,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  X,
  ShieldCheck,
} from "lucide-react";
import Navbar from "../components/Navbar.jsx";
import { apiRequest, downloadProtectedFile } from "../services/api.js";
import { formatCurrency, formatDate } from "../utils/formatters.js";

export default function ClientDashboard() {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [payingInvoiceId, setPayingInvoiceId] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);

  // Itemized Detail Modal State (exercises GET /api/invoices/:id)
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadMyInvoices = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest("/invoices");
      setInvoices(data.invoices || []);
    } catch (err) {
      setError(err.message || "Unable to load your invoices.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMyInvoices();
  }, [loadMyInvoices]);

  const metrics = useMemo(() => {
    return invoices.reduce(
      (acc, inv) => {
        if (inv.status === "Paid") {
          acc.paidTotal += inv.totalAmount;
          acc.paidCount += 1;
        } else {
          acc.dueTotal += inv.totalAmount;
          acc.unpaidCount += 1;
        }
        return acc;
      },
      { dueTotal: 0, paidTotal: 0, paidCount: 0, unpaidCount: 0 },
    );
  }, [invoices]);

  const handleViewDetails = async (invoiceId) => {
    setDetailLoading(true);
    setError("");
    try {
      const data = await apiRequest(`/invoices/${invoiceId}`);
      setSelectedInvoice(data.invoice);
    } catch (err) {
      setError(err.message || "Unable to load invoice details.");
    } finally {
      setDetailLoading(false);
    }
  };

  const handlePayViaStripe = async (invoiceId) => {
    setPayingInvoiceId(invoiceId);
    setError("");
    try {
      const data = await apiRequest("/payments/create-checkout-session", {
        method: "POST",
        body: { invoiceId },
      });

      if (!data.checkoutUrl) {
        throw new Error("Stripe checkout URL was not returned by the server.");
      }

      window.location.assign(data.checkoutUrl);
    } catch (err) {
      setError(err.message || "Unable to initiate Stripe payment.");
      setPayingInvoiceId(null);
    }
  };

  const handleDownloadReceipt = async (invoice) => {
    setDownloadingId(invoice._id);
    setError("");
    try {
      await downloadProtectedFile(
        `/invoices/${invoice._id}/receipt`,
        `VaultPay-Receipt-${invoice.invoiceNumber}.pdf`,
      );
    } catch (err) {
      setError(err.message || "Unable to download PDF receipt.");
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Navbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Client Billing Portal
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Review your Nexus Corporate Services invoices and settle balances
              instantly via Stripe.
            </p>
          </div>

          <button
            type="button"
            onClick={loadMyInvoices}
            disabled={loading}
            className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>Refresh Ledger</span>
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Summary KPIs */}
        <section
          aria-label="Account Summary"
          className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3"
        >
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Balance Due
              </p>
              <Clock className="h-4 w-4 text-amber-600" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-amber-700">
              {formatCurrency(metrics.dueTotal)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {metrics.unpaidCount} open invoice
              {metrics.unpaidCount === 1 ? "" : "s"}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Total Settled
              </p>
              <CheckCircle2
                className="h-4 w-4 text-emerald-600"
                aria-hidden="true"
              />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-emerald-700">
              {formatCurrency(metrics.paidTotal)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {metrics.paidCount} paid invoice
              {metrics.paidCount === 1 ? "" : "s"}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Security Status
              </p>
              <ShieldCheck
                className="h-4 w-4 text-blue-700"
                aria-hidden="true"
              />
            </div>
            <p className="mt-2 text-base font-bold text-slate-900">
              IDOR-Isolated View
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Strictly scoped to your authenticated organization
            </p>
          </div>
        </section>

        {/* Invoices List */}
        <section
          aria-labelledby="client-invoices-heading"
          className="mt-6 rounded-2xl border border-slate-200 bg-white shadow-xs"
        >
          <div className="border-b border-slate-200 px-5 py-4">
            <h2
              id="client-invoices-heading"
              className="text-base font-bold text-slate-900"
            >
              Your Invoices
            </h2>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2.5 py-12 text-sm text-slate-600">
              <Loader2
                className="h-5 w-5 animate-spin text-blue-700"
                aria-hidden="true"
              />
              <span>Fetching your billing records...</span>
            </div>
          ) : invoices.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-semibold text-slate-800">
                No invoices assigned yet.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                When Nexus Corporate Services issues an invoice to your account,
                it will appear here.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <th className="px-5 py-3">Invoice</th>
                      <th className="px-5 py-3">Due Date</th>
                      <th className="px-5 py-3 text-right">Total (USD)</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {invoices.map((inv) => (
                      <tr key={inv._id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-4">
                          <p className="font-mono text-xs font-bold text-slate-900">
                            {inv.invoiceNumber}
                          </p>
                          <p className="mt-0.5 font-medium text-slate-700">
                            {inv.title}
                          </p>
                        </td>
                        <td className="px-5 py-4 text-slate-600">
                          {formatDate(inv.dueDate)}
                        </td>
                        <td className="px-5 py-4 text-right font-semibold tabular-nums text-slate-900">
                          {formatCurrency(inv.totalAmount)}
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold uppercase ${
                              inv.status === "Paid"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                : "border-amber-200 bg-amber-50 text-amber-800"
                            }`}
                          >
                            {inv.status}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => handleViewDetails(inv._id)}
                              disabled={detailLoading}
                              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                            >
                              <FileText
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span>Details</span>
                            </button>

                            {inv.status !== "Paid" ? (
                              <button
                                type="button"
                                onClick={() => handlePayViaStripe(inv._id)}
                                disabled={payingInvoiceId === inv._id}
                                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-800 disabled:opacity-60"
                              >
                                {payingInvoiceId === inv._id ? (
                                  <>
                                    <Loader2
                                      className="h-3.5 w-3.5 animate-spin"
                                      aria-hidden="true"
                                    />
                                    <span>Redirecting...</span>
                                  </>
                                ) : (
                                  <>
                                    <CreditCard
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                    <span>Pay via Stripe</span>
                                  </>
                                )}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleDownloadReceipt(inv)}
                                disabled={downloadingId === inv._id}
                                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-60"
                              >
                                {downloadingId === inv._id ? (
                                  <>
                                    <Loader2
                                      className="h-3.5 w-3.5 animate-spin"
                                      aria-hidden="true"
                                    />
                                    <span>Generating...</span>
                                  </>
                                ) : (
                                  <>
                                    <Download
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                    <span>Receipt PDF</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card Stack */}
              <div className="divide-y divide-slate-200 md:hidden">
                {invoices.map((inv) => (
                  <article key={inv._id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-xs font-bold text-slate-900">
                          {inv.invoiceNumber}
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-slate-900">
                          {inv.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Due {formatDate(inv.dueDate)}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-bold uppercase ${
                          inv.status === "Paid"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : "border-amber-200 bg-amber-50 text-amber-800"
                        }`}
                      >
                        {inv.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <p className="text-base font-bold tabular-nums text-slate-900">
                        {formatCurrency(inv.totalAmount)}
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleViewDetails(inv._id)}
                          className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                        >
                          <FileText
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          <span>Details</span>
                        </button>

                        {inv.status !== "Paid" ? (
                          <button
                            type="button"
                            onClick={() => handlePayViaStripe(inv._id)}
                            disabled={payingInvoiceId === inv._id}
                            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                          >
                            <CreditCard
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>
                              {payingInvoiceId === inv._id
                                ? "Opening..."
                                : "Pay Now"}
                            </span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleDownloadReceipt(inv)}
                            disabled={downloadingId === inv._id}
                            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 disabled:opacity-60"
                          >
                            <Download
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>
                              {downloadingId === inv._id
                                ? "Saving..."
                                : "Receipt"}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
        </section>
      </main>

      {/* Invoice Detail Modal */}
      {selectedInvoice && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-invoice-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <p className="font-mono text-xs font-bold text-blue-700">
                  {selectedInvoice.invoiceNumber}
                </p>
                <h3
                  id="modal-invoice-title"
                  className="mt-0.5 text-lg font-bold text-slate-900"
                >
                  {selectedInvoice.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                aria-label="Close invoice details"
                className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3.5 text-xs">
              <div>
                <p className="text-slate-500">Status</p>
                <p className="mt-0.5 font-bold text-slate-900">
                  {selectedInvoice.status}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Due Date</p>
                <p className="mt-0.5 font-semibold text-slate-900">
                  {formatDate(selectedInvoice.dueDate)}
                </p>
              </div>
              {selectedInvoice.paidAt && (
                <div>
                  <p className="text-slate-500">Settled On</p>
                  <p className="mt-0.5 font-semibold text-emerald-700">
                    {formatDate(selectedInvoice.paidAt)}
                  </p>
                </div>
              )}
              {selectedInvoice.stripePaymentIntentId && (
                <div>
                  <p className="text-slate-500">Stripe Payment Ref</p>
                  <p className="mt-0.5 truncate font-mono text-slate-800">
                    {selectedInvoice.stripePaymentIntentId}
                  </p>
                </div>
              )}
            </div>

            <div className="mt-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Itemized Services
              </p>
              <ul className="mt-2 divide-y divide-slate-200 rounded-xl border border-slate-200">
                {selectedInvoice.lineItems.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                  >
                    <div>
                      <p className="font-medium text-slate-900">
                        {item.description}
                      </p>
                      <p className="text-xs text-slate-500">
                        Qty {item.quantity} × {formatCurrency(item.unitPrice)}
                      </p>
                    </div>
                    <p className="font-semibold tabular-nums text-slate-900">
                      {formatCurrency(item.quantity * item.unitPrice)}
                    </p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4">
              <span className="text-sm font-semibold text-slate-700">
                Total Amount
              </span>
              <span className="text-xl font-bold tabular-nums text-slate-900">
                {formatCurrency(selectedInvoice.totalAmount)}
              </span>
            </div>

            {selectedInvoice.notes && (
              <p className="mt-3 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                <strong>Notes:</strong> {selectedInvoice.notes}
              </p>
            )}

            <div className="mt-6 flex flex-wrap justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                className="min-h-[40px] cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Close
              </button>
              {selectedInvoice.status !== "Paid" ? (
                <button
                  type="button"
                  onClick={() => handlePayViaStripe(selectedInvoice._id)}
                  disabled={payingInvoiceId === selectedInvoice._id}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {payingInvoiceId === selectedInvoice._id
                      ? "Opening Stripe..."
                      : "Pay via Stripe"}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleDownloadReceipt(selectedInvoice)}
                  disabled={downloadingId === selectedInvoice._id}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-60"
                >
                  {downloadingId === selectedInvoice._id ? (
                    <>
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                      <span>Generating PDF...</span>
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>Download Receipt PDF</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
