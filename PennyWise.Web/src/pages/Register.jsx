/* =====================================================
   FILE: src/PennyWise.Web/src/pages/Register.jsx
   PURPOSE: Beautiful split-screen registration page.
   ===================================================== */

import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api, setToken } from '../api/client';
import { Wallet } from 'lucide-react';

export default function Register() {
    const [fullNames, setFullNames] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    async function handleSubmit(e) {
        e.preventDefault();
        setError(''); setLoading(true);
        try {
            await api.register(fullNames, email, password);
            const loginResponse = await api.login(email, password);
            setToken(loginResponse.accessToken);
            navigate('/onboarding');
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    return (
        <div style={{ display: 'flex', minHeight: '100vh', background: '#f4f6f8' }}>

            {/* LEFT SIDE: BRANDING PANEL */}
            <div style={{ flex: '1', background: 'linear-gradient(135deg, #064e3b 0%, #16a34a 100%)', padding: '60px', display: 'flex', flexDirection: 'column', justifyContent: 'center', color: 'white', display: window.innerWidth < 768 ? 'none' : 'flex' }}>

                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '40px' }}>
                    <div style={{ width: '64px', height: '64px', background: 'white', borderRadius: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 24px rgba(0,0,0,0.2)' }}>
                        <Wallet size={32} color="#16a34a" />
                    </div>
                    <h1 style={{ fontSize: '36px', fontWeight: 800, letterSpacing: '-1px', margin: 0 }}>PennyWise</h1>
                </div>

                <h2 style={{ fontSize: '42px', fontWeight: 700, lineHeight: '1.2', marginBottom: '24px' }}>
                    Start your financial journey.
                </h2>
                <p style={{ fontSize: '18px', color: '#dcfce7', marginBottom: '48px', maxWidth: '400px', lineHeight: '1.6' }}>
                    Join thousands of users who are saving smarter, spending better, and achieving their goals.
                </p>
            </div>

            {/* RIGHT SIDE: REGISTRATION FORM */}
            <div style={{ flex: '1', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '30px' }}>
                <div style={{ width: '100%', maxWidth: '420px' }}>

                    <div style={{ textAlign: 'center', marginBottom: '32px' }}>
                        <h2 style={{ fontSize: '32px', fontWeight: 700, marginBottom: '8px' }}>Create Account</h2>
                        <p style={{ color: '#666' }}>Start managing your finances wisely.</p>
                    </div>

                    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <div>
                            <label style={{ display: 'block', marginBottom: 6, fontSize: 14, fontWeight: 500 }}>Full Names</label>
                            <input type="text" required value={fullNames} onChange={(e) => setFullNames(e.target.value)} style={{ width: '100%', padding: '12px 16px', border: '1px solid #ccc', borderRadius: 8, fontSize: 15 }} />
                        </div>

                        <div>
                            <label style={{ display: 'block', marginBottom: 6, fontSize: 14, fontWeight: 500 }}>Email Address</label>
                            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} style={{ width: '100%', padding: '12px 16px', border: '1px solid #ccc', borderRadius: 8, fontSize: 15 }} />
                        </div>

                        <div>
                            <label style={{ display: 'block', marginBottom: 6, fontSize: 14, fontWeight: 500 }}>Password</label>
                            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} style={{ width: '100%', padding: '12px 16px', border: '1px solid #ccc', borderRadius: 8, fontSize: 15 }} />
                        </div>

                        {error && <p style={{ color: '#c0392b', fontSize: 14 }}>{error}</p>}

                        <button type="submit" disabled={loading} style={{ width: '100%', padding: 14, background: '#16a34a', color: 'white', border: 'none', borderRadius: 8, fontSize: 16, fontWeight: 600, cursor: loading ? 'wait' : 'pointer', marginTop: 8 }}>
                            {loading ? 'Creating account...' : 'Sign Up'}
                        </button>
                    </form>

                    <p style={{ marginTop: 24, fontSize: 14, color: '#666', textAlign: 'center' }}>
                        Already have an account? <Link to="/" style={{ color: '#16a34a', textDecoration: 'none', fontWeight: 600 }}>Log In</Link>
                    </p>
                </div>
            </div>
        </div>
    );
}