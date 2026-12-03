/* =====================================================
   FILE: src/PennyWise.Web/src/pages/Onboarding.jsx
   PURPOSE: Guided setup for new users to set currency
            and payday preferences.
   ===================================================== */

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { Wallet, ArrowRight } from 'lucide-react';

export default function Onboarding() {
    const [currency, setCurrency] = useState('ZAR');
    const [paydayFreq, setPaydayFreq] = useState('CalendarMonth');
    const [dayOfMonth, setDayOfMonth] = useState(25);
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    async function handleSubmit(e) {
        e.preventDefault();
        setLoading(true);
        try {
            await api.completeOnboarding({
                currency,
                paydayFrequency: paydayFreq === 'CalendarMonth' ? 'Monthly' : 'Monthly', // Adjust based on DB schema
                dayOfMonth: paydayFreq === 'PaydayCycle' ? dayOfMonth : null
            });
            navigate('/dashboard');
        } catch (err) {
            alert(err.message);
        } finally {
            setLoading(false);
        }
    }

    return (
        <div style={{ minHeight: '100vh', background: '#f4f6f8', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
            <div style={{ background: 'white', maxWidth: 500, width: '100%', borderRadius: 16, boxShadow: '0 10px 40px rgba(0,0,0,0.08)', padding: 40 }}>

                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
                    <div style={{ width: 48, height: 48, background: '#16a34a', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Wallet size={24} color="white" />
                    </div>
                    <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0 }}>Setup your Profile</h1>
                </div>

                <p style={{ color: '#666', marginBottom: 32, fontSize: 15 }}>
                    Let's customize PennyWise to fit how you handle your money. You can change this later in Settings.
                </p>

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>

                    {/* CURRENCY */}
                    <div>
                        <label style={{ display: 'block', fontSize: 14, fontWeight: 600, marginBottom: 8 }}>Preferred Currency</label>
                        <select value={currency} onChange={e => setCurrency(e.target.value)} style={{ width: '100%', padding: 12, border: '1px solid #ccc', borderRadius: 8, fontSize: 15 }}>
                            <option value="ZAR">South African Rand (R)</option>
                            <option value="USD">US Dollar ($)</option>
                            <option value="EUR">Euro (€)</option>
                            <option value="GBP">British Pound (£)</option>
                        </select>
                    </div>

                    {/* PAYDAY CYCLE */}
                    <div>
                        <label style={{ display: 'block', fontSize: 14, fontWeight: 600, marginBottom: 8 }}>How do you plan your months?</label>
                        <div style={{ display: 'flex', gap: 12 }}>
                            <div
                                onClick={() => setPaydayFreq('CalendarMonth')}
                                style={{ flex: 1, padding: 16, border: `2px solid ${paydayFreq === 'CalendarMonth' ? '#16a34a' : '#eee'}`, borderRadius: 8, cursor: 'pointer', background: paydayFreq === 'CalendarMonth' ? '#f0fdf4' : 'white' }}
                            >
                                <strong style={{ display: 'block', marginBottom: 4 }}>Calendar Month</strong>
                                <span style={{ fontSize: 13, color: '#666' }}>1st to the 30th/31st</span>
                            </div>
                            <div
                                onClick={() => setPaydayFreq('PaydayCycle')}
                                style={{ flex: 1, padding: 16, border: `2px solid ${paydayFreq === 'PaydayCycle' ? '#16a34a' : '#eee'}`, borderRadius: 8, cursor: 'pointer', background: paydayFreq === 'PaydayCycle' ? '#f0fdf4' : 'white' }}
                            >
                                <strong style={{ display: 'block', marginBottom: 4 }}>Payday Cycle</strong>
                                <span style={{ fontSize: 13, color: '#666' }}>Starts on payday</span>
                            </div>
                        </div>
                    </div>

                    {/* DAY OF MONTH (Only shows if Payday Cycle is selected) */}
                    {paydayFreq === 'PaydayCycle' && (
                        <div>
                            <label style={{ display: 'block', fontSize: 14, fontWeight: 600, marginBottom: 8 }}>When do you get paid?</label>
                            <select value={dayOfMonth} onChange={e => setDayOfMonth(Number(e.target.value))} style={{ width: '100%', padding: 12, border: '1px solid #ccc', borderRadius: 8, fontSize: 15 }}>
                                {[...Array(31)].map((_, i) => (
                                    <option key={i + 1} value={i + 1}>{i + 1}{i + 1 === 1 ? 'st' : i + 1 === 2 ? 'nd' : i + 1 === 3 ? 'rd' : 'th'} of the month</option>
                                ))}
                            </select>
                        </div>
                    )}

                    <button type="submit" disabled={loading} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, width: '100%', padding: 14, background: '#16a34a', color: 'white', border: 'none', borderRadius: 8, fontSize: 16, fontWeight: 600, cursor: loading ? 'wait' : 'pointer', marginTop: 16 }}>
                        {loading ? 'Saving...' : 'Complete Setup'} <ArrowRight size={20} />
                    </button>
                </form>
            </div>
        </div>
    );
}