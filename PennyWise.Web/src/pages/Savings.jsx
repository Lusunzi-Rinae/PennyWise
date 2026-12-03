/* =====================================================
   FILE: src/PennyWise.Web/src/pages/Savings.jsx
   PURPOSE: Personal and Shared Savings Goals.
   ===================================================== */

import { useEffect, useState } from 'react';
import { api } from '../api/client';

export default function Savings() {
    const isShared = localStorage.getItem('current_env') !== 'personal';
    const spaceId = localStorage.getItem('current_env');

    const [savings, setSavings] = useState([]);
    const [savingsForm, setSavingsForm] = useState({ name: '', target: '' });
    const [loading, setLoading] = useState(true);

    function loadData() {
        setLoading(true);
        api.getSavings().then(d => {
            setSavings(d.goals);
            setLoading(false);
        }).catch(err => {
            console.error(err);
            setLoading(false);
        });
    }

    useEffect(() => {
        loadData();
    }, [isShared]); // Refetch when environment changes

    async function handleCreate(e) {
        e.preventDefault();
        try {
            await api.createSavingsGoal({
                goalName: savingsForm.name,
                targetAmount: Number(savingsForm.target)
            });
            setSavingsForm({ name: '', target: '' });
            loadData();
        } catch (err) {
            alert("Error creating goal: " + err.message);
        }
    }

    async function handleAddFunds(goal) {
        const input = window.prompt(`How much to add to "${goal.GoalName}"?`);
        if (!input) return;
        try {
            await api.addToSavings(goal.SavingsGoalID, Number(input));
            loadData();
        } catch (err) {
            alert("Error adding funds: " + err.message);
        }
    }

    async function handleDelete(id) {
        if (!window.confirm("Delete this savings goal?")) return;
        try {
            await api.deleteSavingsGoal(id);
            loadData();
        } catch (err) {
            alert("Error deleting: " + err.message);
        }
    }

    if (loading) return <p style={{ padding: 40 }}>Loading goals...</p>;

    return (
        <div>
            <h1 style={{ fontSize: 28, marginBottom: 24 }}>
                {isShared ? 'Shared Savings Goals' : 'Savings Goals'}
            </h1>

            <div style={{ background: 'white', padding: 24, borderRadius: 12, marginBottom: 20, boxShadow: '0 2px 12px rgba(0,0,0,0.05)' }}>
                <h2 style={{ fontSize: 18, marginBottom: 16 }}>Create a Goal</h2>
                <form onSubmit={handleCreate} style={{ display: 'flex', gap: 12, alignItems: 'flex-end' }}>
                    <div style={{ flex: '1 1 200px' }}>
                        <label style={{ display: 'block', fontSize: 12, color: '#666', marginBottom: 4 }}>Goal Name</label>
                        <input required value={savingsForm.name} onChange={e => setSavingsForm({ ...savingsForm, name: e.target.value })} placeholder="e.g. New Laptop" style={{ width: '100%', padding: 10, border: '1px solid #ccc', borderRadius: 6 }} />
                    </div>
                    <div style={{ flex: '0 0 150px' }}>
                        <label style={{ display: 'block', fontSize: 12, color: '#666', marginBottom: 4 }}>Target (R)</label>
                        <input required type="number" value={savingsForm.target} onChange={e => setSavingsForm({ ...savingsForm, target: e.target.value })} placeholder="10000" style={{ width: '100%', padding: 10, border: '1px solid #ccc', borderRadius: 6 }} />
                    </div>
                    <button type="submit" style={{ padding: '10px 20px', background: '#8b5cf6', color: 'white', border: 'none', borderRadius: 6, height: 42, fontWeight: 600 }}>Create Goal</button>
                </form>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                {savings.length === 0 && <p style={{ color: '#888' }}>No savings goals set yet.</p>}

                {savings.map(s => {
                    const saved = Number(s.TotalSaved || 0);
                    const target = Number(s.TargetAmount || 0);
                    const percent = target > 0 ? Math.min((saved / target) * 100, 100) : 0;

                    return (
                        <div key={s.SavingsGoalID} style={{ background: 'white', padding: 24, borderRadius: 12, boxShadow: '0 2px 12px rgba(0,0,0,0.05)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                                <strong>{s.GoalName}</strong>
                                <button onClick={() => handleDelete(s.SavingsGoalID)} style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', fontSize: 13 }}>Delete</button>
                            </div>
                            <div style={{ background: '#eee', height: 8, borderRadius: 4, marginBottom: 8, overflow: 'hidden' }}>
                                <div style={{ width: `${percent}%`, background: '#8b5cf6', height: '100%' }}></div>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#666', marginBottom: 12 }}>
                                <span>R {saved.toFixed(2)} saved</span>
                                <span>Target: R {target.toFixed(2)}</span>
                            </div>
                            <button onClick={() => handleAddFunds(s)} style={{ width: '100%', padding: 8, background: '#8b5cf6', color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer', fontWeight: 600 }}>
                                + Add Funds
                            </button>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}