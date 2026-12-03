/* =====================================================
   FILE: src/PennyWise.Web/src/pages/Transactions.jsx
   PURPOSE: Personal Expenses OR Shared Expenses.
   ===================================================== */

import { useEffect, useState } from 'react';
import { api } from '../api/client';

export default function Transactions() {
    const [data, setData] = useState(null);
    const [categories, setCategories] = useState([]);
    const [formData, setFormData] = useState({ description: '', amount: '', categoryId: '', frequency: 'One-Time' });

    const isShared = localStorage.getItem('current_env') !== 'personal';
    const spaceId = localStorage.getItem('current_env');
    const currentMonth = new Date().toISOString().slice(0, 7);

    function loadData() {
        const promises = [api.getDashboard(currentMonth)];
        if (isShared) {
            promises.push(api.getSharedCategories());
        } else {
            promises.push(api.getCategories());
        }

        Promise.all(promises).then(([d, c]) => {
            setData(d);
            setCategories(c.categories || c);
            if ((c.categories || c).length > 0 && !formData.categoryId) {
                setFormData(p => ({ ...p, categoryId: (c.categories || c)[0].SharedExpenseCategoryID || (c.categories || c)[0].ExpenseCategoryID }));
            }
        });
    }

    useEffect(() => {
        setData(null); // Force loading state to prevent old data carry-over
        loadData();
    }, [isShared, currentMonth]);

    async function handleSubmit(e) {
        e.preventDefault();
        if (isShared) {
            await api.createSharedExpense(spaceId, {
                description: formData.description, amount: Number(formData.amount),
                categoryId: Number(formData.categoryId), frequency: formData.frequency
            });
        } else {
            if (formData.frequency === 'One-Time') {
                await api.createExpense({
                    description: formData.description, amount: Number(formData.amount),
                    expenseCategoryId: Number(formData.categoryId), expenseDate: new Date().toISOString().split('T')[0]
                });
            } else {
                await api.createRecurringExpense({
                    expenseName: formData.description, amount: Number(formData.amount),
                    expenseCategoryId: Number(formData.categoryId), frequency: formData.frequency
                });
            }
        }
        setFormData(p => ({ ...p, description: '', amount: '' }));
        loadData();
    }

    async function handleDelete(id) {
        if (!window.confirm("Delete?")) return;
        await api.deleteExpense(id); loadData();
    }

    if (!data) return <p style={{ padding: 40 }}>Loading...</p>;

    return (
        <div>
            <h1 style={{ fontSize: 28, marginBottom: 24 }}>{isShared ? 'Shared Expenses' : 'Expenses'}</h1>

            <div style={{ background: 'white', padding: 24, borderRadius: 12, marginBottom: 20, boxShadow: '0 2px 12px rgba(0,0,0,0.05)' }}>
                <h2 style={{ fontSize: 18, marginBottom: 16 }}>{isShared ? 'Add Shared Expense' : 'Add Expense'}</h2>
                <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                    <div style={{ flex: '1 1 200px' }}>
                        <label style={{ display: 'block', fontSize: 12, color: '#666', marginBottom: 4 }}>Description</label>
                        <input required value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} style={{ width: '100%', padding: 10, border: '1px solid #ccc', borderRadius: 6 }} />
                    </div>
                    <div style={{ flex: '0 0 120px' }}>
                        <label style={{ display: 'block', fontSize: 12, color: '#666', marginBottom: 4 }}>Amount (R)</label>
                        <input required type="number" step="0.01" value={formData.amount} onChange={(e) => setFormData({ ...formData, amount: e.target.value })} style={{ width: '100%', padding: 10, border: '1px solid #ccc', borderRadius: 6 }} />
                    </div>
                    <div style={{ flex: '1 1 150px' }}>
                        <label style={{ display: 'block', fontSize: 12, color: '#666', marginBottom: 4 }}>Category</label>
                        <select value={formData.categoryId} onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })} style={{ width: '100%', padding: 10, border: '1px solid #ccc', borderRadius: 6 }}>
                            {categories.map((c) => <option key={c.SharedExpenseCategoryID || c.ExpenseCategoryID} value={c.SharedExpenseCategoryID || c.ExpenseCategoryID}>{c.CategoryName}</option>)}
                        </select>
                    </div>

                    <div style={{ flex: '0 0 130px' }}>
                        <label style={{ display: 'block', fontSize: 12, color: '#666', marginBottom: 4 }}>Type</label>
                        <select value={formData.frequency} onChange={(e) => setFormData({ ...formData, frequency: e.target.value })} style={{ width: '100%', padding: 10, border: '1px solid #ccc', borderRadius: 6 }}>
                            <option value="One-Time">One-Time</option>
                            <option value="Monthly">Monthly</option>
                        </select>
                    </div>

                    <button type="submit" style={{ padding: '10px 20px', background: isShared ? '#2563eb' : '#dc2626', color: 'white', border: 'none', borderRadius: 6, height: 42 }}>Add</button>
                </form>
            </div>

            <div style={{ background: 'white', padding: 24, borderRadius: 12, boxShadow: '0 2px 12px rgba(0,0,0,0.05)' }}>
                <h2 style={{ fontSize: 18, marginBottom: 16 }}>{isShared ? 'Recent Shared Transactions' : 'Recent Transactions'}</h2>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                        <tr style={{ borderBottom: '1px solid #eee', textAlign: 'left' }}>
                            <th style={{ padding: 8, fontSize: 13, color: '#666' }}>Date</th>
                            <th style={{ padding: 8, fontSize: 13, color: '#666' }}>Description</th>
                            <th style={{ padding: 8, fontSize: 13, color: '#666' }}>Category</th>
                            {isShared && <th style={{ padding: 8, fontSize: 13, color: '#666' }}>Entered By</th>}
                            <th style={{ padding: 8, fontSize: 13, color: '#666', textAlign: 'right' }}>Amount</th>
                            <th style={{ padding: 8, fontSize: 13, color: '#666', textAlign: 'center' }}>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {data.recentTransactions.map((tx) => (
                            <tr key={tx.ExpenseTransactionID} style={{ borderBottom: '1px solid #f5f5f5' }}>
                                <td style={{ padding: 10, fontSize: 14 }}>{tx.ExpenseDate.slice(0, 10)}</td>
                                <td style={{ padding: 10, fontSize: 14 }}>{tx.Description}</td>
                                <td style={{ padding: 10, fontSize: 14, color: '#666' }}>{tx.CategoryName}</td>
                                {isShared && <td style={{ padding: 10, fontSize: 14, color: '#666' }}>{tx.EnteredBy}</td>}
                                <td style={{ padding: 10, fontSize: 14, textAlign: 'right', fontWeight: 600 }}>R {Number(tx.Amount).toFixed(2)}</td>
                                <td style={{ padding: 10, textAlign: 'center' }}>
                                    {!isShared && <button onClick={() => handleDelete(tx.ExpenseTransactionID)} style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', fontSize: 13 }}>Delete</button>}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}