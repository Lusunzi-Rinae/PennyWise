/* =====================================================
   FILE: src/PennyWise.Web/src/pages/Insights.jsx
   PURPOSE: Dedicated page for Insights with Month Navigation.
   ===================================================== */

import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { Sparkles, ArrowRight } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import MonthSelector from '../components/MonthSelector';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#A569BD', '#F45B69', '#5D576B'];

export default function Insights() {
    const [data, setData] = useState(null);
    const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));
    const isShared = localStorage.getItem('current_env') !== 'personal';

    useEffect(() => {
        api.getDashboard(selectedMonth).then(setData).catch(console.error);
    }, [selectedMonth, isShared]);

    if (!data) return <p style={{ padding: 40 }}>Loading insights...</p>;

    return (
        <div>
            {/* HEADER WITH MONTH SELECTOR */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                <h1 style={{ fontSize: 28, margin: 0 }}>
                    {isShared ? 'Shared Insights' : 'Financial Insights'}
                </h1>
                <MonthSelector selectedMonth={selectedMonth} onChange={setSelectedMonth} />
            </div>

            {/* 1. PIE CHART */}
            {data.recentTransactions && data.recentTransactions.length > 0 && (
                <div style={{ background: 'white', padding: 24, borderRadius: 12, marginBottom: 20, boxShadow: '0 2px 12px rgba(0,0,0,0.05)' }}>
                    <h2 style={{ fontSize: 18, marginBottom: 16 }}>Spending Breakdown</h2>
                    <div style={{ height: 300 }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={Object.values(data.recentTransactions.reduce((acc, tx) => {
                                        acc[tx.CategoryName] = acc[tx.CategoryName] || { name: tx.CategoryName, value: 0 };
                                        acc[tx.CategoryName].value += Number(tx.Amount);
                                        return acc;
                                    }, {}))}
                                    cx="50%" cy="50%" outerRadius={100} fill="#8884d8" dataKey="value" label
                                >
                                    {data.recentTransactions.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip formatter={(value) => `R ${Number(value).toFixed(2)}`} />
                                <Legend />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            )}

            {/* 2. SMART INSIGHTS TEXT */}
            {data.insights && data.insights.length > 0 && (
                <div style={{ background: 'linear-gradient(135deg, #eff6ff 0%, #f8fafc 100%)', padding: 24, borderRadius: 12, marginBottom: 20, border: '1px solid #bfdbfe' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                        <Sparkles size={20} color="#2563eb" />
                        <h2 style={{ fontSize: 18, margin: 0, color: '#1e3a8a' }}>Smart Insights</h2>
                    </div>
                    <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {data.insights.map((insight, index) => (
                            <li key={index} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 15, color: '#334155' }}>
                                <ArrowRight size={16} color="#3b82f6" style={{ marginTop: 3, flexShrink: 0 }} />
                                <span>{insight}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {/* 3. HISTORY LINE CHART */}
            {data.history && data.history.length > 0 && (
                <div style={{ background: 'white', padding: 24, borderRadius: 12, boxShadow: '0 2px 12px rgba(0,0,0,0.05)' }}>
                    <h2 style={{ fontSize: 18, marginBottom: 16 }}>Spending Trend (Last 6 Months)</h2>
                    <div style={{ height: 250 }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={data.history} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                <XAxis dataKey="MonthName" axisLine={false} tickLine={false} />
                                <YAxis axisLine={false} tickLine={false} tickFormatter={(value) => `R${value}`} />
                                <Tooltip formatter={(value) => [`R ${Number(value).toFixed(2)}`, 'Spent']} />
                                <Line type="monotone" dataKey="TotalExpense" stroke="#dc2626" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            )}
        </div>
    );
}