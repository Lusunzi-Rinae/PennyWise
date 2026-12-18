/* =====================================================
   FILE: src/PennyWise.Web/src/pages/Dashboard.jsx
   PURPOSE: Dashboard with Month Navigation and Transfer Box.
   ===================================================== */

import { useEffect, useState } from 'react';
import { api } from '../api/client';
import MonthSelector from '../components/MonthSelector';
import { useToast } from '../components/Toast';

export default function Dashboard() {
    const [data, setData] = useState(null);
    const [mySpaces, setMySpaces] = useState([]);
    const [selectedSpaceId, setSelectedSpaceId] = useState('');
    const [contribAmount, setContribAmount] = useState('');

    const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));
    const isShared = localStorage.getItem('current_env') !== 'personal';
    const { addToast } = useToast();

    // 1. Fetch dashboard data when month changes
    useEffect(() => {
        setData(null); // Show loading state when changing months
        api.getDashboard(selectedMonth).then(setData).catch(console.error);
    }, [selectedMonth, isShared]);

    // 2. Fetch shared spaces ONLY ONCE when the page loads
    useEffect(() => {
        if (!isShared) {
            api.getSharedSpaces().then(res => {
                setMySpaces(res.spaces || []);
                if (res.spaces && res.spaces.length > 0) setSelectedSpaceId(res.spaces[0].SharedSpaceID);
            }).catch(console.error);
        }
    }, [isShared]);

    async function handleContribute(e) {
        e.preventDefault();
        if (!selectedSpaceId) return addToast("You don't belong to any shared spaces yet.", 'error');
        try {
            await api.contributeToSpace(selectedSpaceId, Number(contribAmount));
            setContribAmount('');
            addToast("Contribution sent to shared space!", 'success');

            // Wait 1 second for the database to finish writing, then refresh
            setTimeout(() => {
                api.getDashboard(selectedMonth).then(setData);
            }, 1000);

        } catch (err) {
            addToast(err.message, 'error');
        }
    }

    if (!data) return <p style={{ padding: 40 }}>Loading dashboard...</p>;

    const isPositive = data.estimatedAvailableFunds >= 0;

    return (
        <div>
            {/* HEADER WITH MONTH SELECTOR */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                <h1 style={{ fontSize: 28, margin: 0 }}>Dashboard</h1>
                <MonthSelector selectedMonth={selectedMonth} onChange={setSelectedMonth} />
            </div>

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

            {/* TRANSFER TO SHARED SPACE */}
            {!isShared && (
                <div style={{ background: 'white', padding: 24, borderRadius: 12, marginBottom: 20, boxShadow: '0 2px 12px rgba(0,0,0,0.05)', border: '1px solid #bbf7d0', display: mySpaces.length > 0 ? 'flex' : 'none', alignItems: 'center', justifyContent: 'space-between' }}>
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