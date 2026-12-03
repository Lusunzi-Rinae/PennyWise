/* =====================================================
   FILE: src/PennyWise.Web/src/pages/Budgeting.jsx
   PURPOSE: Personal and Shared Budgets.
   ===================================================== */

import { useEffect, useState } from 'react';
import { api } from '../api/client';

export default function Budgeting() {
    const isShared = localStorage.getItem('current_env') !== 'personal';
    const spaceId = localStorage.getItem('current_env');
    const currentMonth = new Date().toISOString().slice(0, 7);

    const [budgets, setBudgets] = useState([]);
    const [categories, setCategories] = useState([]);
    const [budgetForm, setBudgetForm] = useState({ categoryId: '', amount: '' });

    function loadData() {
        const fetchBudgets = isShared ? api.getSharedBudgets(spaceId, currentMonth) : api.getBudgets();
        const fetchCategories = isShared ? api.getSharedCategories() : api.getCategories();

        Promise.all([fetchBudgets, fetchCategories]).then(([b, c]) => {
            setBudgets(b.budgets);
            setCategories(c.categories || c);
            if ((c.categories || c).length > 0) {
                setBudgetForm(p => ({ ...p, categoryId: (c.categories || c)[0].SharedExpenseCategoryID || (c.categories || c)[0].ExpenseCategoryID }));
            }
        });
    }

    useEffect(() => { loadData(); }, [isShared]);

    async function handleCreate(e) {
        e.preventDefault();
        const payload = { expenseCategoryId: Number(budgetForm.categoryId), amount: Number(budgetForm.amount) };

        if (isShared) {
            await api.createSharedBudget(spaceId, payload);
        } else {
            await api.createBudget(payload);
        }
        setBudgetForm(p => ({ ...p, amount: '' }));
        loadData();
    }

    async function handleDelete(id) {
        if (!window.confirm("Delete this budget?")) return;
        if (isShared) {
            await api.deleteSharedBudget(spaceId, id);
        } else {
            await api.deleteBudget(id);
        }
        loadData();
    }

    return (
        <div>
            <h1 style={{ fontSize: 28, marginBottom: 24 }}>{isShared ? 'Shared Category Budgets' : 'Category Budgets'}</h1>

            <div style={{ background: 'white', padding: 24, borderRadius: 12, marginBottom: 20, boxShadow: '0 2px 12px rgba(0,0,0,0.05)' }}>
                <h2 style={{ fontSize: 18, marginBottom: 16 }}>Set a Limit</h2>
                <form onSubmit={handleCreate} style={{ display: 'flex', gap: 12, alignItems: 'flex-end' }}>
                    <div style={{ flex: '1 1 200px' }}>
                        <label style={{ display: 'block', fontSize: 12, color: '#666', marginBottom: 4 }}>Category</label>
                        <select value={budgetForm.categoryId} onChange={e => setBudgetForm({ ...budgetForm, categoryId: e.target.value })} style={{ width: '100%', padding: 10, border: '1px solid #ccc', borderRadius: 6 }}>
                            {categories.map(c => <option key={c.SharedExpenseCategoryID || c.ExpenseCategoryID} value={c.SharedExpenseCategoryID || c.ExpenseCategoryID}>{c.CategoryName}</option>)}
                        </select>
                    </div>
                    <div style={{ flex: '0 0 150px' }}>
                        <label style={{ display: 'block', fontSize: 12, color: '#666', marginBottom: 4 }}>Limit (R)</label>
                        <input required type="number" value={budgetForm.amount} onChange={e => setBudgetForm({ ...budgetForm, amount: e.target.value })} style={{ width: '100%', padding: 10, border: '1px solid #ccc', borderRadius: 6 }} />
                    </div>
                    <button type="submit" style={{ padding: '10px 20px', background: '#2563eb', color: 'white', border: 'none', borderRadius: 6, height: 42 }}>Set Limit</button>
                </form>
            </div>

            <div style={{ background: 'white', padding: 24, borderRadius: 12, boxShadow: '0 2px 12px rgba(0,0,0,0.05)' }}>
                <h2 style={{ fontSize: 18, marginBottom: 16 }}>Your Limits</h2>
                {budgets.length === 0 && <p style={{ color: '#888' }}>No budgets set yet.</p>}

                {budgets.map(b => {
                    const limit = Number(b.TotalBudgetAmount || 0);
                    const spent = Number(b.SpentAmount || 0);
                    let percent = limit > 0 ? (spent / limit) * 100 : 0;
                    if (percent > 100) percent = 100;

                    let color = spent > limit ? '#dc2626' : (percent >= 80 ? '#f59e0b' : '#2563eb');
                    let warning = spent > limit ? "Over budget!" : (percent >= 80 ? "Approaching limit" : null);

                    return (
                        <div key={b.BudgetID || b.SharedBudgetID} style={{ border: '1px solid #eee', padding: 16, borderRadius: 8, marginBottom: 12 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                                <strong>{b.BudgetName.replace(' Budget', '').replace(' (Shared)', '')}</strong>
                                <span>Spent: <strong style={{ color: color }}>R {spent.toFixed(2)}</strong> / R {limit.toFixed(2)}</span>
                            </div>
                            <div style={{ background: '#eee', height: 8, borderRadius: 4, overflow: 'hidden' }}>
                                <div style={{ width: `${percent}%`, background: color, height: '100%' }}></div>
                            </div>
                            {warning && <p style={{ color: color, fontSize: 12, marginTop: 6, fontWeight: 600 }}>{warning}</p>}
                            <div style={{ marginTop: 8, textAlign: 'right' }}>
                                <button onClick={() => handleDelete(b.BudgetID || b.SharedBudgetID)} style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer' }}>Delete</button>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}