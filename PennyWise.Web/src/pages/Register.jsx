/* =====================================================
   FILE: src/PennyWise.Web/src/pages/Register.jsx
   PURPOSE: 3-step registration: Name/Email -> PIN -> Password.
   ===================================================== */

import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api, setToken } from '../api/client';
import { Wallet } from 'lucide-react';

export default function Register() {
    const [step, setStep] = useState(1);
    const [fullNames, setFullNames] = useState('');
    const [email, setEmail] = useState('');
    const [pin, setPin] = useState('');
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [userId, setUserId] = useState(null);

    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    async function handleStart(e) {
        e.preventDefault();
        setError(''); setLoading(true);
        try {
            await api.startRegister(fullNames, email);
            setStep(2);
        } catch (err) { setError(err.message); } finally { setLoading(false); }
    }

    async function handleVerify(e) {
        e.preventDefault();
        setError(''); setLoading(true);
        try {
            const res = await api.verifyPin(email, pin);
            setUserId(res.userId);
            setStep(3);
        } catch (err) { setError(err.message); } finally { setLoading(false); }
    }

    async function handleSetPassword(e) {
        e.preventDefault();
        setError('');
        if (password !== confirm) return setError('Passwords do not match.');
        if (password.length < 8) return setError('Password must be at least 8 characters.');
        setLoading(true);
        try {
            const res = await api.setPassword(userId, password);
            setToken(res.accessToken);
            localStorage.setItem('current_env', 'personal');
            navigate('/onboarding');
        } catch (err) { setError(err.message); } finally { setLoading(false); }
    }

    async function handleResend() {
        setError('');
        try { await api.resendPin(email); alert('New PIN sent.'); }
        catch (err) { setError(err.message); }
    }

    const inputStyle = { width: '100%', padding: '12px 16px', border: '1px solid #ccc', borderRadius: 8, fontSize: 15 };
    const labelStyle = { display: 'block', marginBottom: 6, fontSize: 14, fontWeight: 500 };

    return (
        <div style={{ display: 'flex', minHeight: '100vh', background: '#f4f6f8' }}>
            <div style={{ flex: '1', background: 'linear-gradient(135deg, #064e3b 0%, #16a34a 100%)', padding: '60px', display: 'flex', flexDirection: 'column', justifyContent: 'center', color: 'white', display: window.innerWidth < 768 ? 'none' : 'flex' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '40px' }}>
                    <div style={{ width: '64px', height: '64px', background: 'white', borderRadius: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 24px rgba(0,0,0,0.2)' }}>
                        <Wallet size={32} color="#16a34a" />
                    </div>
                    <h1 style={{ fontSize: '36px', fontWeight: 800, letterSpacing: '-1px', margin: 0 }}>PennyWise</h1>
                </div>
                <h2 style={{ fontSize: '42px', fontWeight: 700, lineHeight: '1.2', marginBottom: '24px' }}>Start your financial journey.</h2>
                <p style={{ fontSize: '18px', color: '#dcfce7', marginBottom: '48px', maxWidth: '400px', lineHeight: '1.6' }}>Join thousands of users saving smarter and achieving their goals.</p>
            </div>

            <div style={{ flex: '1', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '30px' }}>
                <div style={{ width: '100%', maxWidth: '420px' }}>
                    <div style={{ textAlign: 'center', marginBottom: '32px' }}>
                        <h2 style={{ fontSize: '32px', fontWeight: 700, marginBottom: '8px' }}>
                            {step === 1 ? 'Create Account' : step === 2 ? 'Verify Email' : 'Set Password'}
                        </h2>
                        <p style={{ color: '#666' }}>
                            {step === 1 ? 'Start managing your finances wisely.' :
                                step === 2 ? `We sent a 6-digit PIN to ${email}.` :
                                    'Create a strong password to secure your account.'}
                        </p>
                    </div>

                    {error && <p style={{ color: '#c0392b', fontSize: 14, marginBottom: 12 }}>{error}</p>}

                    {step === 1 && (
                        <form onSubmit={handleStart} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            <div><label style={labelStyle}>Full Names</label><input type="text" required value={fullNames} onChange={e => setFullNames(e.target.value)} style={inputStyle} /></div>
                            <div><label style={labelStyle}>Email Address</label><input type="email" required value={email} onChange={e => setEmail(e.target.value)} style={inputStyle} /></div>
                            <button type="submit" disabled={loading} style={{ padding: 14, background: '#16a34a', color: 'white', border: 'none', borderRadius: 8, fontSize: 16, fontWeight: 600, cursor: 'pointer', marginTop: 8 }}>
                                {loading ? 'Sending PIN...' : 'Send Verification Code'}
                            </button>
                            <p style={{ textAlign: 'center', fontSize: 14, color: '#666' }}>Already have an account? <Link to="/" style={{ color: '#16a34a', fontWeight: 600, textDecoration: 'none' }}>Log In</Link></p>
                        </form>
                    )}

                    {step === 2 && (
                        <form onSubmit={handleVerify} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            <div><label style={labelStyle}>6-Digit PIN</label><input type="text" required value={pin} onChange={e => setPin(e.target.value)} maxLength={6} placeholder="123456" style={{ ...inputStyle, letterSpacing: '8px', textAlign: 'center', fontSize: 20 }} /></div>
                            <button type="submit" disabled={loading} style={{ padding: 14, background: '#2563eb', color: 'white', border: 'none', borderRadius: 8, fontSize: 16, fontWeight: 600, cursor: 'pointer' }}>
                                {loading ? 'Verifying...' : 'Verify PIN'}
                            </button>
                            <button type="button" onClick={handleResend} style={{ background: 'none', border: 'none', color: '#16a34a', fontWeight: 600, fontSize: 14, cursor: 'pointer' }}>Resend PIN</button>
                        </form>
                    )}

                    {step === 3 && (
                        <form onSubmit={handleSetPassword} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            <div><label style={labelStyle}>Password</label><input type="password" required value={password} onChange={e => setPassword(e.target.value)} style={inputStyle} /></div>
                            <div><label style={labelStyle}>Confirm Password</label><input type="password" required value={confirm} onChange={e => setConfirm(e.target.value)} style={inputStyle} /></div>
                            <button type="submit" disabled={loading} style={{ padding: 14, background: '#16a34a', color: 'white', border: 'none', borderRadius: 8, fontSize: 16, fontWeight: 600, cursor: 'pointer' }}>
                                {loading ? 'Creating Account...' : 'Create Account'}
                            </button>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
}