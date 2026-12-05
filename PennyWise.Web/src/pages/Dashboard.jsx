/* =====================================================
   FILE: src/PennyWise.Web/src/pages/Dashboard.jsx
   PURPOSE: Clean, punchy dashboard focused on the bottom
            line numbers and quick actions.
   ===================================================== */

import { useEffect, useState } from 'react';
import { api } from '../api/client';

export default function Dashboard() {
    const [data, setData] = useState(null);
    const [mySpaces, setMySpaces] = useState([]);
    const [selectedSpaceId, setSelectedSpaceId] = useState('');
    const [contribAmount, setContribAmount] = useState('');

    const currentMonth = new Date().toISOString().slice(0, 7);
    const isShared = localStorage.getItem('current_env') !== 'personal';

    function loadData() {
        api.getDashboard(currentMonth).then(setData).catch(console.error);

        if (!isShared) {
            api.getSharedSpaces().then(res => {
                setMySpaces(res.spaces);
                if (res.spaces.length > 0) setSelectedSpaceId(res.spaces[0].SharedSpaceID);
            }).catch(console.error);
        }
    }

    useEffect(() => { loadData(); }, [currentMonth, isShared]);

    async function handleContribute(e) {
        e.preventDefault();
        if (!selectedSpaceId) return alert("You don't belong to any shared spaces yet.");
        try {
            await api.contributeToSpace(selectedSpaceId, Number(contribAmount));
            setContribAmount('');
            loadData();
            alert("Contribution sent to shared space!");
        } catch (err) { alert(err.message); }
    }

    if (!data) return <p style={{ padding: 40 }}>Waking up server... This may take 30 seconds on the first load</p>;

    const isPositive = data.estimatedAvailableFunds >= 0;

    return (
        <div>
            <h1 style={{ fontSize: 28, marginBottom: 24 }}>Dashboard</h1>

            {/* BIG HEADLINE NUMBER */}
            <div style={{ background: 'white', padding: 30, borderRadius: 12, marginBottom: 20, boxShadow: '0 2px 12px rgba(0,0,0,0.05)' }}>
                <p style={{ fontSize: 14, color: '#666', marginBottom: 8 }}>
                    {isShared ? 'Available Shared Pot' : `Estimated Available Funds — ${data.month}`}
                </p>
                <p style={{ fontSize: 48, fontWeight: 700, color: isPositive ? '#16a34a' : '#dc2626' }}>
                    R {data.estimatedAvailableFunds.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
                <p style={{ fontSize: 12, color: '#888', marginTop: 12, fontStyle: 'italic' }}>{data.disclaimer}</p>
            </div>

            {/* TRANSFER TO SHARED SPACE (Only shows in Personal Mode) */}
            {!isShared && mySpaces.length > 0 && (
                <div style={{ background: 'white', padding: 24, borderRadius: 12, marginBottom: 20, boxShadow: '0 2px 12px rgba(0,0,0,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', border: '1px solid #bbf7d0' }}>
                    <div>
                        <h3 style={{ fontSize: 16, marginBottom: 4, color: '#16a34a' }}>Move Money to Shared Space</h3>
                        <p style={{ fontSize: 13, color: '#666' }}>Transfer funds from your personal account to a household pot.</p>
                    </div>
                    <form onSubmit={handleContribute} style={{ display: 'flex', gap: 10 }}>
                        <select value={selectedSpaceId} onChange={e => setSelectedSpaceId(e.target.value)} style={{ padding: 10, border: '1px solid #ccc', borderRadius: 6 }}>
                            {mySpaces.map(s => <option key={s.SharedSpaceID} value={s.SharedSpaceID}>{s.SpaceName}</option>)}
                        </select>
                        <input required type="number" placeholder="Amount (R)" value={contribAmount} onChange={e => setContribAmount(e.target.value)} style={{ padding: 10, border: '1px solid #ccc', borderRadius: 6, width: 120 }} />
                        <button type="submit" style={{ padding: '10px 20px', background: '#16a34a', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: 600 }}>Transfer</button>
                    </form>
                </div>
            )}

            {/* INCOME / EXPENSES ROW */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                <div style={{ background: 'white', padding: 24, borderRadius: 12, boxShadow: '0 2px 12px rgba(0,0,0,0.05)' }}>
                    <p style={{ fontSize: 13, color: '#666', marginBottom: 8 }}>
                        {isShared ? 'Total Contributions' : 'Actual Income Received'}
                    </p>
                    <p style={{ fontSize: 28, fontWeight: 600, color: '#16a34a' }}>R {data.actualIncome.toLocaleString('en-ZA', { minimumFractionDigits: 2 })}</p>
                </div>
                <div style={{ background: 'white', padding: 24, borderRadius: 12, boxShadow: '0 2px 12px rgba(0,0,0,0.05)' }}>
                    <p style={{ fontSize: 13, color: '#666', marginBottom: 8 }}>
                        {isShared ? 'Shared Expenses' : 'Monthly Expenses'}
                    </p>
                    <p style={{ fontSize: 28, fontWeight: 600, color: '#dc2626' }}>R {data.monthlyExpenses.toLocaleString('en-ZA', { minimumFractionDigits: 2 })}</p>
                </div>
            </div>
        </div>
    );
}