import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Trash2,
  RefreshCw,
  DollarSign,
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
  Lock,
  X,
} from "lucide-react";
import Navbar from "../components/Navbar.jsx";
import { apiRequest } from "../services/api.js";
import {
  formatCurrency,
  formatDate,
  getDefaultDueDate,
} from "../utils/formatters.js";

const EMPTY_LINE_ITEM = { description: "", quantity: 1, unitPrice: "" };

export default function AdminDashboard() {
  const [invoices, setInvoices] = useState([]);
  const [summary, setSummary] = useState({
    totalBilled: 0,
    totalCollected: 0,
    totalOutstanding: 0,
    paidCount: 0,
    unpaidCount: 0,
  });
  const [clients, setClients] = useState([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Create Invoice Form State
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState("");
  const [deletingId, setDeletingId] = useState(null);

  const [clientId, setClientId] = useState("");
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState(getDefaultDueDate(15));
  const [notes, setNotes] = useState(
    "Net 15 corporate invoice. Instant settlement via Stripe.",
  );
  const [lineItems, setLineItems] = useState([{ ...EMPTY_LINE_ITEM }]);

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [invoiceData, clientData] = await Promise.all([
        apiRequest("/admin/invoices"),
        apiRequest("/auth/clients"),
      ]);
      setInvoices(invoiceData.invoices || []);
      if (invoiceData.summary) setSummary(invoiceData.summary);
      setClients(clientData.clients || []);
    } catch (err) {
      setError(err.message || "Failed to load administrative ledger.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const filteredInvoices = useMemo(() => {
    if (statusFilter === "All") return invoices;
    return invoices.filter((inv) => inv.status === statusFilter);
  }, [invoices, statusFilter]);

  const estimatedTotal = useMemo(() => {
    return lineItems.reduce((sum, item) => {
      const qty = Number(item.quantity) || 0;
      const price = Number(item.unitPrice) || 0;
      return sum + qty * price;
    }, 0);
  }, [lineItems]);

  const updateLineItem = (index, field, value) => {
    setLineItems((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item,
      ),
    );
    setFormError("");
  };

  const addLineItem = () => {
    if (lineItems.length >= 25) return;
    setLineItems((prev) => [...prev, { ...EMPTY_LINE_ITEM }]);
  };

  const removeLineItem = (index) => {
    if (lineItems.length <= 1) return;
    setLineItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const resetForm = () => {
    setClientId("");
    setTitle("");
    setDueDate(getDefaultDueDate(15));
    setNotes("Net 15 corporate invoice. Instant settlement via Stripe.");
    setLineItems([{ ...EMPTY_LINE_ITEM }]);
    setFormError("");
  };

  const handleCreateInvoice = async (e) => {
    e.preventDefault();
    setFormError("");
    setSuccessMsg("");

    if (!clientId) {
      setFormError("Please select a target client.");
      return;
    }
    if (title.trim().length < 3) {
      setFormError("Invoice title must be at least 3 characters.");
      return;
    }
    if (!dueDate) {
      setFormError("Please select a due date.");
      return;
    }

    const sanitizedItems = [];
    for (let i = 0; i < lineItems.length; i += 1) {
      const item = lineItems[i];
      const desc = item.description.trim();
      const qty = Number(item.quantity);
      const price = Number(item.unitPrice);

      if (desc.length < 2) {
        setFormError(
          `Line item #${i + 1} needs a description (min 2 characters).`,
        );
        return;
      }
      if (!Number.isInteger(qty) || qty < 1) {
        setFormError(
          `Line item #${i + 1} quantity must be a whole number of at least 1.`,
        );
        return;
      }
      if (!Number.isFinite(price) || price < 1) {
        setFormError(`Line item #${i + 1} unit price must be at least $1.00.`);
        return;
      }
      sanitizedItems.push({
        description: desc,
        quantity: qty,
        unitPrice: price,
      });
    }

    setCreating(true);
    try {
      const data = await apiRequest("/admin/invoices", {
        method: "POST",
        body: {
          clientId,
          title: title.trim(),
          dueDate,
          lineItems: sanitizedItems,
          notes: notes.trim(),
        },
      });

      setSuccessMsg(
        `Invoice ${data.invoice.invoiceNumber} (${formatCurrency(data.invoice.totalAmount)}) issued successfully.`,
      );
      resetForm();
      setShowCreateForm(false);
      await loadDashboardData();
    } catch (err) {
      setFormError(err.message || "Unable to create invoice.");
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteInvoice = async (invoice) => {
    if (invoice.status === "Paid") return;
    setDeletingId(invoice._id);
    setError("");
    setSuccessMsg("");

    try {
      await apiRequest(`/admin/invoices/${invoice._id}`, { method: "DELETE" });
      setSuccessMsg(`Unpaid invoice ${invoice.invoiceNumber} deleted.`);
      await loadDashboardData();
    } catch (err) {
      setError(err.message || "Failed to delete invoice.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Navbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Page Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Accounts Receivable Command
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Issue corporate retainers, monitor live Stripe settlements, and
              audit client ledgers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={loadDashboardData}
              disabled={loading}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowCreateForm((prev) => !prev);
                setFormError("");
              }}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-800"
            >
              {showCreateForm ? (
                <>
                  <X className="h-4 w-4" aria-hidden="true" />
                  <span>Close Form</span>
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>New Invoice</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Alerts */}
        {error && (
          <div
            role="alert"
            className="mt-5 flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="mt-5 flex items-center justify-between gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
          >
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setSuccessMsg("")}
              aria-label="Dismiss notification"
              className="cursor-pointer rounded p-1 hover:bg-emerald-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* KPI Cards */}
        <section
          aria-label="Financial Overview"
          className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3"
        >
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Total Billed
              </p>
              <DollarSign
                className="h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">
              {formatCurrency(summary.totalBilled)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {invoices.length} total invoice{invoices.length === 1 ? "" : "s"}{" "}
              issued
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Collected Revenue
              </p>
              <CheckCircle2
                className="h-4 w-4 text-emerald-600"
                aria-hidden="true"
              />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-emerald-700">
              {formatCurrency(summary.totalCollected)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {summary.paidCount} settled via Stripe webhook
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Outstanding A/R
              </p>
              <Clock className="h-4 w-4 text-amber-600" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-amber-700">
              {formatCurrency(summary.totalOutstanding)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {summary.unpaidCount} awaiting client payment
            </p>
          </div>
        </section>

        {/* Create Invoice Panel */}
        {showCreateForm && (
          <section
            aria-labelledby="create-invoice-heading"
            className="mt-6 rounded-2xl border border-blue-200 bg-white p-5 shadow-sm sm:p-6"
          >
            <div className="mb-5 flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h2
                  id="create-invoice-heading"
                  className="text-lg font-bold text-slate-900"
                >
                  Generate New Client Invoice
                </h2>
                <p className="text-xs text-slate-600">
                  Totals are verified server-side in integer cents and locked to
                  Unpaid status.
                </p>
              </div>
              <span className="text-sm font-bold tabular-nums text-blue-700">
                Preview: {formatCurrency(estimatedTotal)}
              </span>
            </div>

            {formError && (
              <div
                role="alert"
                className="mb-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            <form
              onSubmit={handleCreateInvoice}
              noValidate
              className="space-y-5"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="clientId"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Bill To (Client)
                  </label>
                  <select
                    id="clientId"
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    className="mt-1.5 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
                  >
                    <option value="">Select a registered client...</option>
                    {clients.map((client) => (
                      <option key={client.id} value={client.id}>
                        {client.companyName} — {client.name} ({client.email})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="title"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Contract / Invoice Title
                  </label>
                  <input
                    id="title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Q4 M&A Advisory Retainer"
                    className="mt-1.5 block min-h-[42px] w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="dueDate"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Due Date
                  </label>
                  <input
                    id="dueDate"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="mt-1.5 block min-h-[42px] w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
                  />
                </div>
              </div>

              {/* Line Items */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-800">
                    Line Items (USD)
                  </span>
                  <button
                    type="button"
                    onClick={addLineItem}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add Line Item</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {lineItems.map((item, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-12 sm:items-center"
                    >
                      <div className="sm:col-span-6">
                        <label htmlFor={`desc-${idx}`} className="sr-only">
                          Item description
                        </label>
                        <input
                          id={`desc-${idx}`}
                          type="text"
                          value={item.description}
                          onChange={(e) =>
                            updateLineItem(idx, "description", e.target.value)
                          }
                          placeholder="Service description (e.g., Compliance Audit)"
                          className="block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 sm:col-span-5">
                        <div>
                          <label htmlFor={`qty-${idx}`} className="sr-only">
                            Quantity
                          </label>
                          <input
                            id={`qty-${idx}`}
                            type="number"
                            min="1"
                            step="1"
                            value={item.quantity}
                            onChange={(e) =>
                              updateLineItem(idx, "quantity", e.target.value)
                            }
                            placeholder="Qty"
                            className="block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label htmlFor={`price-${idx}`} className="sr-only">
                            Unit Price USD
                          </label>
                          <input
                            id={`price-${idx}`}
                            type="number"
                            min="1"
                            step="0.01"
                            value={item.unitPrice}
                            onChange={(e) =>
                              updateLineItem(idx, "unitPrice", e.target.value)
                            }
                            placeholder="Unit Price ($)"
                            className="block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="flex justify-end sm:col-span-1">
                        <button
                          type="button"
                          onClick={() => removeLineItem(idx)}
                          disabled={lineItems.length <= 1}
                          aria-label={`Remove line item ${idx + 1}`}
                          className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="notes"
                  className="block text-sm font-semibold text-slate-800"
                >
                  Invoice Notes (Optional)
                </label>
                <input
                  id="notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Payment terms or engagement reference"
                  className="mt-1.5 block min-h-[42px] w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setShowCreateForm(false);
                  }}
                  className="min-h-[42px] cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:opacity-60"
                >
                  {creating ? (
                    <>
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                      <span>Issuing Invoice...</span>
                    </>
                  ) : (
                    <span>
                      Issue Invoice ({formatCurrency(estimatedTotal)})
                    </span>
                  )}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Ledger Section */}
        <section
          aria-labelledby="ledger-heading"
          className="mt-6 rounded-2xl border border-slate-200 bg-white shadow-xs"
        >
          <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <h2
              id="ledger-heading"
              className="text-base font-bold text-slate-900"
            >
              All Corporate Invoices
            </h2>

            <div
              className="flex items-center gap-1.5"
              role="group"
              aria-label="Filter by status"
            >
              {["All", "Unpaid", "Paid"].map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`min-h-[34px] cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    statusFilter === status
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2.5 py-12 text-sm text-slate-600">
              <Loader2
                className="h-5 w-5 animate-spin text-blue-700"
                aria-hidden="true"
              />
              <span>Loading corporate ledger...</span>
            </div>
          ) : filteredInvoices.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-semibold text-slate-800">
                No invoices match this filter.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Click &ldquo;New Invoice&rdquo; above to bill a registered
                client.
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
                      <th className="px-5 py-3">Client</th>
                      <th className="px-5 py-3">Due Date</th>
                      <th className="px-5 py-3 text-right">Amount</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Control</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredInvoices.map((inv) => (
                      <tr key={inv._id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-4">
                          <p className="font-mono text-xs font-bold text-slate-900">
                            {inv.invoiceNumber}
                          </p>
                          <p className="mt-0.5 font-medium text-slate-700">
                            {inv.title}
                          </p>
                        </td>
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">
                            {inv.clientId?.companyName || "Client"}
                          </p>
                          <p className="text-xs text-slate-500">
                            {inv.clientId?.email}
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
                        <td className="px-5 py-4 text-right">
                          {inv.status === "Paid" ? (
                            <span
                              title="Paid invoices are immutable financial records"
                              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500"
                            >
                              <Lock
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span>Settled</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleDeleteInvoice(inv)}
                              disabled={deletingId === inv._id}
                              aria-label={`Delete unpaid invoice ${inv.invoiceNumber}`}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                            >
                              <Trash2
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span>
                                {deletingId === inv._id
                                  ? "Deleting..."
                                  : "Delete"}
                              </span>
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card Stack */}
              <div className="divide-y divide-slate-200 md:hidden">
                {filteredInvoices.map((inv) => (
                  <article key={inv._id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-xs font-bold text-slate-900">
                          {inv.invoiceNumber}
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-slate-900">
                          {inv.title}
                        </p>
                        <p className="text-xs text-slate-600">
                          {inv.clientId?.companyName} ({inv.clientId?.email})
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

                    <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
                      <div>
                        <p className="text-xs text-slate-500">
                          Due {formatDate(inv.dueDate)}
                        </p>
                        <p className="text-base font-bold tabular-nums text-slate-900">
                          {formatCurrency(inv.totalAmount)}
                        </p>
                      </div>
                      {inv.status === "Paid" ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Settled</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleDeleteInvoice(inv)}
                          disabled={deletingId === inv._id}
                          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
