/* =====================================================
   FILE: src/PennyWise.Web/src/pages/Report.jsx
   PURPOSE: Printable report (Personal & Shared) with 
            selectable period and monthly breakdown.
   ===================================================== */

import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { ArrowLeft, Printer } from 'lucide-react';
import { useToast } from '../components/Toast';

function currentMonthKey() {
    return new Date().toISOString().slice(0, 7);
}

function addMonths(ym, delta) {
    const [y, m] = ym.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    return d.toISOString().slice(0, 7);
}

function formatMonthLabel(ym) {
    const [y, m] = ym.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('en-ZA', { month: 'short', year: 'numeric' });
}

function formatDate(value) {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
    return d.toLocaleDateString('en-ZA', { day: '2-digit', month: 'short', year: 'numeric' });
}

function money(n) {
    return `R ${Number(n || 0).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function Report() {
    const [period, setPeriod] = useState('current');
    const [data, setData] = useState(null);
    const [error, setError] = useState(null);
    const navigate = useNavigate();
    const { addToast } = useToast();

    // Read environment from localStorage (same as api/client.js)
    const isSharedEnv = localStorage.getItem('current_env') && localStorage.getItem('current_env') !== 'personal';

    const { from, to } = useMemo(() => {
        const now = currentMonthKey();
        switch (period) {
            case 'last-month': {
                const m = addMonths(now, -1);
                return { from: m, to: m };
            }
            case 'last-3': return { from: addMonths(now, -2), to: now };
            case 'last-6': return { from: addMonths(now, -5), to: now };
            case 'last-12': return { from: addMonths(now, -11), to: now };
            case 'current':
            default: return { from: now, to: now };
        }
    }, [period]);

    useEffect(() => {
        let cancelled = false;
        setData(null);
        setError(null);

        api.getReportSummary(from, to)
            .then(res => { if (!cancelled) setData(res); })
            .catch(err => {
                if (!cancelled) {
                    setError(err?.message || 'Failed to load report data.');
                    addToast(err?.message || 'Failed to load report data.', 'error');
                }
            });

        return () => { cancelled = true; };
    }, [from, to, addToast]);

    if (error) return <p style={{ padding: 40 }}>{error}</p>;
    if (!data) return <p style={{ padding: 40 }}>Generating Report...</p>;

    const holder = data.accountHolder || {};
    const totals = data.totals || {};
    const monthly = data.monthly || [];
    const transactions = data.transactions || [];
    const isSharedReport = data.isShared || isSharedEnv;

    const titleLabel = data.label || (from === to
        ? `${isSharedReport ? 'Shared Statement' : 'Monthly Statement'} for ${formatMonthLabel(from)}`
        : `${isSharedReport ? 'Shared Statement' : 'Financial Statement'}: ${formatMonthLabel(from)} – ${formatMonthLabel(to)}`);

    return (
        <div className="report-container" style={{ maxWidth: '850px', margin: '0 auto', padding: '40px', background: 'white', minHeight: '100vh' }}>
            {/* TOOLBAR */}
            <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px', gap: '12px', flexWrap: 'wrap' }}>
                <button onClick={() => navigate('/dashboard')} style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'none', border: 'none', cursor: 'pointer', color: '#666', fontSize: '15px' }}>
                    <ArrowLeft size={20} /> Back to Dashboard
                </button>

                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                    <label htmlFor="report-period" style={{ fontSize: '14px', color: '#666' }}>Report period:</label>
                    <select
                        id="report-period"
                        value={period}
                        onChange={(e) => setPeriod(e.target.value)}
                        style={{ padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: '6px', fontSize: '14px', background: 'white' }}
                    >
                        <option value="current">Current month</option>
                        <option value="last-month">Last month</option>
                        <option value="last-3">Last 3 months</option>
                        <option value="last-6">Last 6 months</option>
                        <option value="last-12">Last 12 months</option>
                    </select>
                    <button onClick={() => window.print()} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 20px', background: '#16a34a', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 600 }}>
                        <Printer size={18} /> Download / Print PDF
                    </button>
                </div>
            </div>

            {/* REPORT HEADER */}
            <div style={{ borderBottom: '2px solid #16a34a', paddingBottom: '20px', marginBottom: '30px' }}>
                <h1 style={{ fontSize: '32px', margin: '0 0 8px 0', color: '#111' }}>
                    {isSharedReport ? 'PennyWise Shared Report' : 'PennyWise Report'}
                </h1>
                <p style={{ fontSize: '16px', color: '#666', margin: 0 }}>{titleLabel}</p>
            </div>

            {/* ACCOUNT HOLDER / GENERATED BY */}
            <div style={{ marginBottom: '36px' }}>
                <h2 style={{ fontSize: '20px', marginBottom: '16px', color: '#333' }}>
                    {isSharedReport ? 'Prepared For' : 'Account Holder'}
                </h2>
                <p style={{ margin: '4px 0' }}><strong>Name:</strong> {holder.FullNames}</p>
                <p style={{ margin: '4px 0' }}><strong>Email:</strong> {holder.EmailAddress}</p>
                <p style={{ margin: '4px 0' }}><strong>Generated On:</strong> {formatDate(data.generatedAt || new Date())}</p>
            </div>

            {/* FINANCIAL SUMMARY */}
            <div style={{ marginBottom: '36px' }}>
                <h2 style={{ fontSize: '20px', marginBottom: '16px', color: '#333' }}>Financial Summary</h2>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <tbody>
                        <tr style={{ borderBottom: '1px solid #eee' }}>
                            <td style={{ padding: '12px 0', color: '#666' }}>
                                {isSharedReport ? 'Total Contributions' : 'Total Actual Income'}
                            </td>
                            <td style={{ padding: '12px 0', textAlign: 'right', fontWeight: 600, color: '#16a34a' }}>{money(totals.actualIncome)}</td>
                        </tr>
                        <tr style={{ borderBottom: '1px solid #eee' }}>
                            <td style={{ padding: '12px 0', color: '#666' }}>
                                {isSharedReport ? 'Shared Expenses' : 'Total Expenses'}
                            </td>
                            <td style={{ padding: '12px 0', textAlign: 'right', fontWeight: 600, color: '#dc2626' }}>{money(totals.totalExpenses)}</td>
                        </tr>
                        <tr>
                            <td style={{ padding: '16px 0', fontWeight: 700, fontSize: '18px' }}>
                                {isSharedReport ? 'Estimated Shared Pot Remaining' : 'Estimated Available Funds'}
                            </td>
                            <td style={{ padding: '16px 0', textAlign: 'right', fontWeight: 700, fontSize: '18px', color: (totals.estimatedAvailableFunds || 0) >= 0 ? '#16a34a' : '#dc2626' }}>{money(totals.estimatedAvailableFunds)}</td>
                        </tr>
                    </tbody>
                </table>
                <p style={{ fontSize: '12px', color: '#888', marginTop: '10px', fontStyle: 'italic' }}>
                    {isSharedReport
                        ? 'These figures are estimates based on recorded shared contributions and shared expenses.'
                        : 'These figures are estimates based on information recorded by the account holder and are not a bank balance.'}
                </p>
            </div>

            {/* MONTHLY BREAKDOWN */}
            {monthly.length > 1 && (
                <div style={{ marginBottom: '36px' }}>
                    <h2 style={{ fontSize: '20px', marginBottom: '16px', color: '#333' }}>Monthly Breakdown</h2>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '14px' }}>
                        <thead>
                            <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e5e7eb' }}>
                                <th style={{ padding: '10px', color: '#666' }}>Month</th>
                                <th style={{ padding: '10px', color: '#666', textAlign: 'right' }}>
                                    {isSharedReport ? 'Contributions' : 'Income'}
                                </th>
                                <th style={{ padding: '10px', color: '#666', textAlign: 'right' }}>Expenses</th>
                                <th style={{ padding: '10px', color: '#666', textAlign: 'right' }}>Net</th>
                            </tr>
                        </thead>
                        <tbody>
                            {monthly.map(row => (
                                <tr key={row.month} style={{ borderBottom: '1px solid #eee' }}>
                                    <td style={{ padding: '10px' }}>{formatMonthLabel(row.month)}</td>
                                    <td style={{ padding: '10px', textAlign: 'right', color: '#16a34a' }}>{money(row.actualIncome)}</td>
                                    <td style={{ padding: '10px', textAlign: 'right', color: '#dc2626' }}>{money(row.expenses)}</td>
                                    <td style={{ padding: '10px', textAlign: 'right', fontWeight: 600, color: (row.estimatedAvailableFunds || 0) >= 0 ? '#16a34a' : '#dc2626' }}>
                                        {money(row.estimatedAvailableFunds)}
                                    </td>
                                </tr>
                            ))}
                            <tr style={{ borderTop: '2px solid #e5e7eb', fontWeight: 700 }}>
                                <td style={{ padding: '10px' }}>Total</td>
                                <td style={{ padding: '10px', textAlign: 'right' }}>{money(totals.actualIncome)}</td>
                                <td style={{ padding: '10px', textAlign: 'right' }}>{money(totals.totalExpenses)}</td>
                                <td style={{ padding: '10px', textAlign: 'right', color: (totals.estimatedAvailableFunds || 0) >= 0 ? '#16a34a' : '#dc2626' }}>
                                    {money(totals.estimatedAvailableFunds)}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            )}

            {/* TRANSACTIONS */}
            <div>
                <h2 style={{ fontSize: '20px', marginBottom: '16px', color: '#333' }}>
                    {isSharedReport ? 'Shared Transactions' : 'Transactions'}
                </h2>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                    <thead>
                        <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e5e7eb' }}>
                            <th style={{ padding: '10px', fontSize: '13px', color: '#666' }}>Date</th>
                            <th style={{ padding: '10px', fontSize: '13px', color: '#666' }}>Description</th>
                            <th style={{ padding: '10px', fontSize: '13px', color: '#666' }}>Category</th>
                            {isSharedReport && <th style={{ padding: '10px', fontSize: '13px', color: '#666' }}>Entered By</th>}
                            <th style={{ padding: '10px', fontSize: '13px', color: '#666', textAlign: 'right' }}>Amount</th>
                        </tr>
                    </thead>
                    <tbody>
                        {transactions.length === 0 ? (
                            <tr>
                                <td colSpan={isSharedReport ? 5 : 4} style={{ padding: '24px', textAlign: 'center', color: '#999', fontSize: '14px' }}>
                                    No transactions recorded for this period.
                                </td>
                            </tr>
                        ) : transactions.map(tx => (
                            <tr key={tx.ExpenseTransactionID} style={{ borderBottom: '1px solid #eee' }}>
                                <td style={{ padding: '10px', fontSize: '13px' }}>{formatDate(tx.ExpenseDate)}</td>
                                <td style={{ padding: '10px', fontSize: '13px' }}>{tx.Description}</td>
                                <td style={{ padding: '10px', fontSize: '13px', color: '#666' }}>{tx.CategoryName}</td>
                                {isSharedReport && <td style={{ padding: '10px', fontSize: '13px', color: '#666' }}>{tx.EnteredBy}</td>}
                                <td style={{ padding: '10px', fontSize: '13px', textAlign: 'right' }}>{money(tx.Amount)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {data.transactionsTruncated && (
                    <p style={{ fontSize: '12px', color: '#888', marginTop: '8px', fontStyle: 'italic' }}>
                        Showing the most recent transactions in the selected period.
                    </p>
                )}
            </div>

            {/* FOOTER */}
            <div style={{ marginTop: '48px', paddingTop: '16px', borderTop: '1px solid #e5e7eb', fontSize: '12px', color: '#666' }}>
                <p style={{ margin: 0 }}>
                    {isSharedReport
                        ? 'This statement is based on shared contributions and shared expenses recorded for this shared space.'
                        : 'This statement is an estimate based on information recorded by the account holder. It is not a bank balance.'}
                </p>
                <p style={{ margin: '4px 0 0 0' }}>
                    Generated by PennyWise on {formatDate(data.generatedAt || new Date())}.
                </p>
            </div>
        </div>
    );
}