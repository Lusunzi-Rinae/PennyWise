/* =====================================================
   FILE: src/PennyWise.Web/src/pages/Income.jsx
   PURPOSE: Personal Income with Next Payday and Pause.
   ===================================================== */

import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { Pause, Play, Trash2 } from 'lucide-react';

export default function Income() {
    const [incomes, setIncomes] = useState([]);
    const [formData, setFormData] = useState({ description: '', amount: '', incomeType: 'Regular', frequency: 'Monthly' });
    const isShared = localStorage.getItem('current_env') !== 'personal';

    function loadData() {
        if (!isShared) {
            api.getIncomeSources().then(d => setIncomes(d.incomeSources));
        }
    }

    useEffect(() => { loadData(); }, [isShared]);

    async function handleSubmit(e) {
        e.preventDefault();
        if (formData.frequency === 'One-Time') {
            await api.createOneTimeIncome({ sourceName: formData.description, amount: Number(formData.amount) });
        } else {
            await api.createIncome({
                sourceName: formData.description,
                incomeType: formData.incomeType,
                expectedAmount: Number(formData.amount),
                frequency: formData.frequency
            });
        }
        setFormData(p => ({ ...p, description: '', amount: '' }));
        loadData();
    }

    async function handleToggle(id) {
        await api.toggleIncomeStatus(id);
        loadData();
    }

    async function handleDelete(id) {
        if (!window.confirm("Permanently delete this income source? This will remove its history.")) return;
        await api.deleteIncomeSource(id);
        loadData();
    }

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
            <h1 style={{ fontSize: 28, marginBottom: 24 }}>Income Sources</h1>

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
                            <option value="Monthly">Monthly</option>
                            <option value="Weekly">Weekly</option>
                            <option value="Biweekly">Biweekly</option>
                            <option value="One-Time">One-Time</option>
                        </select>
                    </div>
                    <button type="submit" style={{ padding: '10px 24px', background: '#16a34a', color: 'white', border: 'none', borderRadius: 6, height: 42, fontWeight: 600 }}>Add</button>
                </form>
            </div>

            <div style={{ background: 'white', padding: 24, borderRadius: 12, boxShadow: '0 2px 12px rgba(0,0,0,0.05)' }}>
                <h2 style={{ fontSize: 18, marginBottom: 16 }}>Active Income Sources</h2>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                        <tr style={{ borderBottom: '1px solid #eee', textAlign: 'left' }}>
                            <th style={{ padding: 8, fontSize: 13, color: '#666' }}>Source</th>
                            <th style={{ padding: 8, fontSize: 13, color: '#666' }}>Frequency</th>
                            <th style={{ padding: 8, fontSize: 13, color: '#666', textAlign: 'right' }}>Amount</th>
                            <th style={{ padding: 8, fontSize: 13, color: '#666' }}>Next Payday</th>
                            <th style={{ padding: 8, fontSize: 13, color: '#666', textAlign: 'center' }}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {incomes.map(inc => (
                            <tr key={inc.IncomeSourceID} style={{ borderBottom: '1px solid #f5f5f5', opacity: inc.IsActive ? 1 : 0.5 }}>
                                <td style={{ padding: 10, fontWeight: 600 }}>{inc.SourceName}</td>
                                <td style={{ padding: 10, color: '#666' }}>{inc.Frequency}</td>
                                <td style={{ padding: 10, textAlign: 'right', fontWeight: 600, color: '#16a34a' }}>R {Number(inc.ExpectedAmount).toFixed(2)}</td>
                                <td style={{ padding: 10, color: '#666' }}>
                                    {inc.Frequency === 'Irregular' || !inc.NextDueDate ? 'N/A' :
                                        new Date(inc.NextDueDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
                                    }
                                </td>
                                <td style={{ padding: 10, textAlign: 'center', display: 'flex', gap: 8, justifyContent: 'center' }}>
                                    <button onClick={() => handleToggle(inc.IncomeSourceID)} title={inc.IsActive ? "Pause" : "Resume"} style={{ background: inc.IsActive ? '#f59e0b' : '#16a34a', color: 'white', border: 'none', borderRadius: 4, padding: '6px 8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
                                        {inc.IsActive ? <Pause size={14} /> : <Play size={14} />}
                                        {inc.IsActive ? 'Pause' : 'Resume'}
                                    </button>
                                    <button onClick={() => handleDelete(inc.IncomeSourceID)} title="Delete" style={{ background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: 4, padding: '6px 8px', cursor: 'pointer' }}>
                                        <Trash2 size={14} />
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}