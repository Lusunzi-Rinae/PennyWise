/* =====================================================
   FILE: src/PennyWise.Web/src/pages/Income.jsx
   PURPOSE: Personal Income ONLY. (Contributions moved to Dashboard).
   ===================================================== */

import { useEffect, useState } from 'react';
import { api } from '../api/client';

export default function Income() {
    const [incomes, setIncomes] = useState([]);
    const [formData, setFormData] = useState({ description: '', amount: '', incomeType: 'Regular', frequency: 'Monthly' });

    const isShared = localStorage.getItem('current_env') !== 'personal';

    useEffect(() => {
        setIncomes([]); // Clear data immediately to prevent carry-over
        if (!isShared) {
            api.getIncomeSources().then(d => setIncomes(d.incomeSources));
        }
    }, [isShared]);

    async function handleSubmit(e) {
        e.preventDefault();
        if (formData.frequency === 'One-Time') {
            await api.createOneTimeIncome({ sourceName: formData.description, amount: Number(formData.amount) });
        } else {
            await api.createIncome({ sourceName: formData.description, incomeType: formData.incomeType, expectedAmount: Number(formData.amount), frequency: formData.frequency });
        }
        setFormData(p => ({ ...p, description: '', amount: '' }));
        api.getIncomeSources().then(d => setIncomes(d.incomeSources));
    }

    // Show a placeholder if they land here in Shared mode
    if (isShared) {
        return (
            <div>
                <h1 style={{ fontSize: 28, marginBottom: 24 }}>Contributions</h1>
                <div style={{ background: 'white', padding: 24, borderRadius: 12, boxShadow: '0 2px 12px rgba(0,0,0,0.05)', textAlign: 'center', padding: 60 }}>
                    <h2 style={{ fontSize: 20, marginBottom: 8 }}>Contributions are handled on your Personal Dashboard</h2>
                    <p style={{ color: '#666' }}>Switch to your Personal Workspace to transfer money into this household pot.</p>
                </div>
            </div>
        );
    }

    return (
        <div>
            <h1 style={{ fontSize: 28, marginBottom: 24 }}>Income</h1>

            <div style={{ background: 'white', padding: 24, borderRadius: 12, marginBottom: 20, boxShadow: '0 2px 12px rgba(0,0,0,0.05)' }}>
                <h2 style={{ fontSize: 18, marginBottom: 16 }}>Add Income / Cash</h2>
                <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 12, alignItems: 'flex-end' }}>
                    <div style={{ flex: '1 1 200px' }}>
                        <label style={{ display: 'block', fontSize: 12, color: '#666', marginBottom: 4 }}>Name</label>
                        <input required value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} style={{ width: '100%', padding: 10, border: '1px solid #ccc', borderRadius: 6 }} />
                    </div>

                    <div style={{ flex: '0 0 150px' }}>
                        <label style={{ display: 'block', fontSize: 12, color: '#666', marginBottom: 4 }}>Amount (R)</label>
                        <input required type="number" step="0.01" value={formData.amount} onChange={e => setFormData({ ...formData, amount: e.target.value })} style={{ width: '100%', padding: 10, border: '1px solid #ccc', borderRadius: 6 }} />
                    </div>

                    <div style={{ flex: '1 1 120px' }}>
                        <label style={{ display: 'block', fontSize: 12, color: '#666', marginBottom: 4 }}>Frequency</label>
                        <select value={formData.frequency} onChange={e => setFormData({ ...formData, frequency: e.target.value })} style={{ width: '100%', padding: 10, border: '1px solid #ccc', borderRadius: 6 }}>
                            <option value="Monthly">Monthly</option><option value="Weekly">Weekly</option><option value="One-Time">One-Time</option>
                        </select>
                    </div>

                    <button type="submit" style={{ padding: '10px 24px', background: '#16a34a', color: 'white', border: 'none', borderRadius: 6, height: 42 }}>Add</button>
                </form>
            </div>

            <div style={{ background: 'white', padding: 24, borderRadius: 12, boxShadow: '0 2px 12px rgba(0,0,0,0.05)' }}>
                <h2 style={{ fontSize: 18, marginBottom: 16 }}>Active Income Sources</h2>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead><tr style={{ borderBottom: '1px solid #eee', textAlign: 'left' }}><th>Source</th><th>Frequency</th><th style={{ textAlign: 'right' }}>Expected</th></tr></thead>
                    <tbody>
                        {incomes.map(inc => (
                            <tr key={inc.IncomeSourceID} style={{ borderBottom: '1px solid #f5f5f5' }}>
                                <td style={{ padding: 10 }}>{inc.SourceName}</td>
                                <td style={{ padding: 10, color: '#666' }}>{inc.Frequency}</td>
                                <td style={{ padding: 10, textAlign: 'right', fontWeight: 600 }}>R {Number(inc.ExpectedAmount).toFixed(2)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}