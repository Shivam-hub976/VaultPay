import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { CheckCircle2, XCircle, Loader2, ArrowLeft, Clock } from "lucide-react";
import Navbar from "../components/Navbar.jsx";
import { apiRequest } from "../services/api.js";
import { formatCurrency } from "../utils/formatters.js";

export default function PaymentStatusPage({ status }) {
  const [searchParams] = useSearchParams();
  const invoiceId = searchParams.get("invoice_id");

  const [invoice, setInvoice] = useState(null);
  const [checking, setChecking] = useState(
    status === "success" && Boolean(invoiceId),
  );
  const [pollExhausted, setPollExhausted] = useState(false);

  // Never trust the success URL alone — verify settlement from our database via Stripe Webhook
  useEffect(() => {
    if (status !== "success" || !invoiceId) return undefined;

    let isCancelled = false;
    let timerId = null;
    const maxAttempts = 6;

    const verifyInvoiceStatus = async (attempt = 1) => {
      try {
        const data = await apiRequest(`/invoices/${invoiceId}`);
        if (isCancelled) return;

        setInvoice(data.invoice);

        if (data.invoice?.status === "Paid") {
          setChecking(false);
          return;
        }

        if (attempt < maxAttempts) {
          timerId = setTimeout(() => verifyInvoiceStatus(attempt + 1), 1500);
        } else {
          setChecking(false);
          setPollExhausted(true);
        }
      } catch {
        if (!isCancelled) {
          setChecking(false);
          setPollExhausted(true);
        }
      }
    };

    verifyInvoiceStatus(1);

    return () => {
      isCancelled = true;
      if (timerId) clearTimeout(timerId);
    };
  }, [status, invoiceId]);

  const isConfirmedPaid = invoice?.status === "Paid";

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Navbar />

      <main className="mx-auto flex w-full max-w-xl flex-1 items-center justify-center px-4 py-12">
        <section className="w-full rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs sm:p-8">
          {status === "cancel" ? (
            <>
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-600">
                <XCircle className="h-8 w-8" aria-hidden="true" />
              </span>
              <h1 className="mt-4 text-xl font-bold text-slate-900">
                Payment Cancelled
              </h1>
              <p className="mt-2 text-sm text-slate-600">
                No charges were made. Your invoice remains open and you can
                complete payment whenever you are ready.
              </p>
            </>
          ) : checking ? (
            <>
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-blue-700">
                <Loader2 className="h-8 w-8 animate-spin" aria-hidden="true" />
              </span>
              <h1 className="mt-4 text-xl font-bold text-slate-900">
                Confirming Cryptographic Settlement
              </h1>
              <p className="mt-2 text-sm text-slate-600">
                Waiting for Stripe&rsquo;s server-to-server webhook signature
                verification...
              </p>
            </>
          ) : isConfirmedPaid ? (
            <>
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
              </span>
              <h1 className="mt-4 text-xl font-bold text-slate-900">
                Payment Verified &amp; Settled
              </h1>
              <p className="mt-2 text-sm text-slate-600">
                Invoice{" "}
                <strong className="font-mono text-slate-900">
                  {invoice.invoiceNumber}
                </strong>{" "}
                for{" "}
                <strong className="tabular-nums text-slate-900">
                  {formatCurrency(invoice.totalAmount)}
                </strong>{" "}
                has been verified via Stripe Webhook and marked{" "}
                <strong>Paid</strong>.
              </p>
            </>
          ) : (
            <>
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-blue-700">
                <Clock className="h-8 w-8" aria-hidden="true" />
              </span>
              <h1 className="mt-4 text-xl font-bold text-slate-900">
                Payment Processing
              </h1>
              <p className="mt-2 text-sm text-slate-600">
                {pollExhausted
                  ? "Your payment was submitted to Stripe. The invoice will update automatically as soon as the Stripe webhook completes."
                  : "Return to your dashboard to view the latest status of your invoice."}
              </p>
            </>
          )}

          <div className="mt-6">
            <Link
              to="/dashboard"
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white no-underline transition hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Return to Billing Portal</span>
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
