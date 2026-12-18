/* =====================================================
   FILE: src/PennyWise.Web/src/pages/Login.jsx
   PURPOSE: Login + 2FA + Stepped Forgot Password flow.
   ===================================================== */

import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api, setToken } from '../api/client';
import { Wallet, ShieldCheck, TrendingUp } from 'lucide-react';

function maskEmail(email) {
    if (!email) return '';
    const [name, domain] = email.split('@');
    if (!name || !domain) return email;
    if (name.length <= 2) return `*@${domain}`;
    return `${name[0]}${'*'.repeat(name.length - 2)}${name[name.length - 1]}@${domain}`;
}

export default function Login() {
    // modes: 'login', '2fa', 'forgot-email', 'forgot-pin', 'forgot-password'
    const [mode, setMode] = useState('login');

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    // 2FA
    const [challengeId, setChallengeId] = useState(null);
    const [twoFaPin, setTwoFaPin] = useState('');

    // Reset states
    const [pin, setPin] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirm, setConfirm] = useState('');

    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [isDeactivated, setIsDeactivated] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        fetch(`${import.meta.env.VITE_API_URL || ''}/health`).catch(() => { });
    }, []);

    function finishLogin(token) {
        setToken(token);
        localStorage.setItem('current_env', 'personal');
        navigate('/dashboard');
    }

    async function handleLogin(e) {
        e.preventDefault();
        setError('');
        setIsDeactivated(false);
        setLoading(true);
        try {
            const res = await api.login(email, password);
            if (res.requires2FA) {
                setChallengeId(res.challengeId);
                setMode('2fa');
                return;
            }
            finishLogin(res.accessToken || res.token);
        } catch (err) {
            const msg = err.message || 'Login failed.';
            setError(msg);
            if (msg.toLowerCase().includes('deactivated')) {
                setIsDeactivated(true);
            }
        } finally {
            setLoading(false);
        }
    }

    async function handleVerify2FA(e) {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            const res = await api.verifyTwoFactor(challengeId, twoFaPin);
            finishLogin(res.accessToken || res.token);
        } catch (err) {
            setError(err.message || 'Invalid verification code.');
        } finally {
            setLoading(false);
        }
    }

    async function handleReactivate() {
        setError('');
        setLoading(true);
        try {
            await api.reactivateAccount(email, password);
            const res = await api.login(email, password);
            if (res.requires2FA) {
                setChallengeId(res.challengeId);
                setMode('2fa');
                return;
            }
            finishLogin(res.accessToken || res.token);
        } catch (err) {
            setError(err.message || 'Failed to reactivate account.');
        } finally {
            setLoading(false);
        }
    }

    async function handleSendResetPin(e) {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            await api.forgotPassword(email);
            setMode('forgot-pin');
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    async function handleVerifyResetPin(e) {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            await api.verifyResetPin(email, pin);
            setMode('forgot-password');
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    async function handleResetPassword(e) {
        e.preventDefault();
        setError('');
        if (newPassword !== confirm) return setError('Passwords do not match.');
        if (newPassword.length < 8) return setError('Password must be at least 8 characters.');
        setLoading(true);
        try {
            await api.resetPassword(email, pin, newPassword);
            alert('Password reset. You can now log in.');
            resetFlow();
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    function resetFlow() {
        setMode('login');
        setPassword('');
        setPin('');
        setTwoFaPin('');
        setChallengeId(null);
        setNewPassword('');
        setConfirm('');
        setError('');
        setIsDeactivated(false);
    }

    const inputStyle = { width: '100%', padding: '12px 16px', border: '1px solid #ccc', borderRadius: 8, fontSize: 15 };
    const labelStyle = { display: 'block', marginBottom: 6, fontSize: 14, fontWeight: 500 };
    const btnStyle = { padding: 14, color: 'white', border: 'none', borderRadius: 8, fontSize: 16, fontWeight: 600, cursor: 'pointer', width: '100%' };

    return (
        <div style={{ display: 'flex', minHeight: '100vh', background: '#f4f6f8' }}>

            {/* LEFT BRANDING (hidden on small screens) */}
            <div
                className="pw-login-left"
                style={{
                    flex: '1',
                    background: 'linear-gradient(135deg, #064e3b 0%, #16a34a 100%)',
                    padding: '60px',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    color: 'white',
                    display: window.innerWidth < 768 ? 'none' : 'flex'
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '40px' }}>
                    <div style={{ width: '64px', height: '64px', background: 'white', borderRadius: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 24px rgba(0,0,0,0.2)' }}>
                        <Wallet size={32} color="#16a34a" />
                    </div>
                    <h1 style={{ fontSize: '36px', fontWeight: 800, letterSpacing: '-1px', margin: 0 }}>PennyWise</h1>
                </div>
                <h2 style={{ fontSize: '42px', fontWeight: 700, lineHeight: '1.2', marginBottom: '24px' }}>Manage your finances wisely.</h2>
                <p style={{ fontSize: '18px', color: '#dcfce7', marginBottom: '48px', maxWidth: '400px', lineHeight: '1.6' }}>
                    Track your spending, reach your savings goals, and take complete control of your financial future.
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '16px' }}><ShieldCheck size={24} /> Secure & private financial tracking</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '16px' }}><TrendingUp size={24} /> Real-time budget insights</div>
                </div>
            </div>

            {/* RIGHT FORM AREA */}
            <div style={{ flex: '1', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '30px 20px' }}>
                <div style={{ width: '100%', maxWidth: '420px' }}>

                    {/* HEADER */}
                    <div style={{ textAlign: 'center', marginBottom: '32px' }}>
                        <h2 style={{ fontSize: '32px', fontWeight: 700, marginBottom: '8px' }}>
                            {mode === 'login' ? 'Welcome back' :
                                mode === '2fa' ? 'Two-Factor Verification' :
                                    mode === 'forgot-email' ? 'Forgot Password?' :
                                        mode === 'forgot-pin' ? 'Verify Reset Code' :
                                            'Create New Password'}
                        </h2>
                        <p style={{ color: '#666' }}>
                            {mode === 'login' ? 'Log in to your PennyWise account.' :
                                mode === '2fa' ? `Enter the 6-digit code sent to ${maskEmail(email)}.` :
                                    mode === 'forgot-email' ? 'Enter your email to receive a reset PIN.' :
                                        mode === 'forgot-pin' ? `Enter the PIN sent to ${maskEmail(email)}.` :
                                            'Choose a strong new password for your account.'}
                        </p>
                    </div>

                    {error && <p style={{ color: '#c0392b', fontSize: 14, marginBottom: 12 }}>{error}</p>}

                    {/* LOGIN */}
                    {mode === 'login' && (
                        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            <div>
                                <label style={labelStyle}>Email Address</label>
                                <input type="email" required value={email} onChange={e => setEmail(e.target.value)} style={inputStyle} />
                            </div>
                            <div>
                                <label style={labelStyle}>Password</label>
                                <input type="password" required value={password} onChange={e => setPassword(e.target.value)} style={inputStyle} />
                            </div>
                            <button type="submit" disabled={loading} style={{ ...btnStyle, background: '#16a34a' }}>
                                {loading ? 'Logging in...' : 'Log In'}
                            </button>

                            {isDeactivated && (
                                <button
                                    type="button"
                                    disabled={loading}
                                    onClick={handleReactivate}
                                    style={{ ...btnStyle, background: '#f59e0b' }}
                                >
                                    Reactivate My Account
                                </button>
                            )}

                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, gap: 10, flexWrap: 'wrap' }}>
                                <span style={{ color: '#666' }}>
                                    Don't have an account?{' '}
                                    <Link to="/register" style={{ color: '#16a34a', fontWeight: 600, textDecoration: 'none' }}>Sign Up</Link>
                                </span>
                                <span
                                    onClick={() => { setMode('forgot-email'); setError(''); }}
                                    style={{ color: '#2563eb', fontWeight: 600, cursor: 'pointer' }}
                                >
                                    Forgot Password?
                                </span>
                            </div>
                        </form>
                    )}

                    {/* 2FA PIN */}
                    {mode === '2fa' && (
                        <form onSubmit={handleVerify2FA} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            <div>
                                <label style={labelStyle}>6-Digit Verification Code</label>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    required
                                    value={twoFaPin}
                                    onChange={e => setTwoFaPin(e.target.value)}
                                    maxLength={6}
                                    placeholder="123456"
                                    style={{ ...inputStyle, letterSpacing: '8px', textAlign: 'center', fontSize: 20 }}
                                />
                            </div>
                            <button type="submit" disabled={loading} style={{ ...btnStyle, background: '#16a34a' }}>
                                {loading ? 'Verifying...' : 'Verify & Log In'}
                            </button>
                            <button type="button" onClick={resetFlow} style={{ background: 'none', border: 'none', color: '#666', fontSize: 14, cursor: 'pointer' }}>
                                Back to Login
                            </button>
                        </form>
                    )}

                    {/* FORGOT EMAIL */}
                    {mode === 'forgot-email' && (
                        <form onSubmit={handleSendResetPin} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            <div>
                                <label style={labelStyle}>Email Address</label>
                                <input type="email" required value={email} onChange={e => setEmail(e.target.value)} style={inputStyle} />
                            </div>
                            <button type="submit" disabled={loading} style={{ ...btnStyle, background: '#2563eb' }}>
                                {loading ? 'Sending...' : 'Send Reset PIN'}
                            </button>
                            <button type="button" onClick={resetFlow} style={{ background: 'none', border: 'none', color: '#666', fontSize: 14, cursor: 'pointer' }}>
                                Back to Login
                            </button>
                        </form>
                    )}

                    {/* FORGOT PIN */}
                    {mode === 'forgot-pin' && (
                        <form onSubmit={handleVerifyResetPin} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            <div>
                                <label style={labelStyle}>6-Digit PIN</label>
                                <input
                                    type="text"
                                    required
                                    value={pin}
                                    onChange={e => setPin(e.target.value)}
                                    maxLength={6}
                                    placeholder="123456"
                                    style={{ ...inputStyle, letterSpacing: '8px', textAlign: 'center', fontSize: 20 }}
                                />
                            </div>
                            <button type="submit" disabled={loading} style={{ ...btnStyle, background: '#2563eb' }}>
                                {loading ? 'Verifying...' : 'Verify PIN'}
                            </button>
                            <button type="button" onClick={resetFlow} style={{ background: 'none', border: 'none', color: '#666', fontSize: 14, cursor: 'pointer' }}>
                                Back to Login
                            </button>
                        </form>
                    )}

                    {/* FORGOT PASSWORD (Create New) */}
                    {mode === 'forgot-password' && (
                        <form onSubmit={handleResetPassword} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            <div>
                                <label style={labelStyle}>New Password</label>
                                <input type="password" required value={newPassword} onChange={e => setNewPassword(e.target.value)} style={inputStyle} />
                            </div>
                            <div>
                                <label style={labelStyle}>Confirm New Password</label>
                                <input type="password" required value={confirm} onChange={e => setConfirm(e.target.value)} style={inputStyle} />
                            </div>
                            <button type="submit" disabled={loading} style={{ ...btnStyle, background: '#16a34a' }}>
                                {loading ? 'Saving...' : 'Reset Password'}
                            </button>
                            <button type="button" onClick={resetFlow} style={{ background: 'none', border: 'none', color: '#666', fontSize: 14, cursor: 'pointer' }}>
                                Cancel
                            </button>
                        </form>
                    )}

                </div>
            </div>
        </div>
    );
}