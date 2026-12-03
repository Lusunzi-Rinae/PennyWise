/* =====================================================
   FILE: src/PennyWise.Web/src/pages/Profile.jsx
   PURPOSE: User Profile and the new Accordion-style 
            "Security & Login" settings menu.
   ===================================================== */

import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { ChevronDown, ChevronUp } from 'lucide-react';

export default function Profile() {
    const [activeTab, setActiveTab] = useState('profile');
    const [profile, setProfile] = useState(null);

    // --- ACCORDION STATE ---
    // This tracks which section is currently open inside "Security & Login"
    const [openSection, setOpenSection] = useState(null);

    // --- PASSWORD STATE ---
    const [pwForm, setPwForm] = useState({ current: '', new: '', confirm: '' });
    const [pwStatus, setPwStatus] = useState({ type: '', message: '' });

    // Fetch user profile on load
    function loadData() {
        api.getProfile().then(p => setProfile(p.user)).catch(console.error);
    }
    useEffect(() => { loadData(); }, []);

    // Handle Password Change
    async function handleChangePassword(e) {
        e.preventDefault();
        setPwStatus({ type: '', message: '' });

        if (pwForm.new !== pwForm.confirm) {
            return setPwStatus({ type: 'error', message: 'New passwords do not match.' });
        }

        try {
            const res = await api.changePassword(pwForm.current, pwForm.new);
            setPwStatus({ type: 'success', message: res.message });
            setPwForm({ current: '', new: '', confirm: '' });
        } catch (err) {
            setPwStatus({ type: 'error', message: err.message });
        }
    }

    // Toggle the accordion sections
    const toggleSection = (section) => {
        setOpenSection(openSection === section ? null : section);
    };

    if (!profile) return <p style={{ padding: 40 }}>Loading...</p>;

    return (
        <div>
            <h1 style={{ fontSize: 28, marginBottom: 24 }}>Profile & Settings</h1>

            {/* TOP TABS (Profile / Settings) */}
            <div style={{ display: 'flex', borderBottom: '1px solid #e5e7eb', marginBottom: 24 }}>
                <button onClick={() => setActiveTab('profile')} style={{ padding: '12px 24px', background: 'none', border: 'none', borderBottom: activeTab === 'profile' ? '2px solid #2563eb' : '2px solid transparent', color: activeTab === 'profile' ? '#2563eb' : '#666', fontSize: 16, fontWeight: 500, cursor: 'pointer' }}>Profile</button>
                <button onClick={() => setActiveTab('settings')} style={{ padding: '12px 24px', background: 'none', border: 'none', borderBottom: activeTab === 'settings' ? '2px solid #2563eb' : '2px solid transparent', color: activeTab === 'settings' ? '#2563eb' : '#666', fontSize: 16, fontWeight: 500, cursor: 'pointer' }}>Settings</button>
            </div>

            {/* ===================================================== */}
            {/* PROFILE TAB */}
            {/* ===================================================== */}
            {activeTab === 'profile' && (
                <div style={{ background: 'white', padding: 24, borderRadius: 12, boxShadow: '0 2px 12px rgba(0,0,0,0.05)' }}>
                    <h2 style={{ fontSize: 18, marginBottom: 20 }}>Your Details</h2>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
                        <div><p style={{ fontSize: 13, color: '#666', marginBottom: 4 }}>Full Name</p><p style={{ fontSize: 16, fontWeight: 500 }}>{profile.FullNames}</p></div>
                        <div><p style={{ fontSize: 13, color: '#666', marginBottom: 4 }}>Email Address</p><p style={{ fontSize: 16, fontWeight: 500 }}>{profile.EmailAddress}</p></div>
                        <div><p style={{ fontSize: 13, color: '#666', marginBottom: 4 }}>Member Since</p><p style={{ fontSize: 16, fontWeight: 500 }}>{new Date(profile.CreatedAt).toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' })}</p></div>
                    </div>
                </div>
            )}

            {/* ===================================================== */}
            {/* SETTINGS TAB */}
            {/* ===================================================== */}
            {activeTab === 'settings' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

                    {/* MAIN SECURITY & LOGIN CARD */}
                    <div style={{ background: 'white', borderRadius: 12, boxShadow: '0 2px 12px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
                        <div style={{ padding: '20px 24px', borderBottom: '1px solid #eee' }}>
                            <h2 style={{ fontSize: 20, margin: 0 }}>Security & Login</h2>
                            <p style={{ fontSize: 14, color: '#666', margin: '4px 0 0 0' }}>Manage how you log in and secure your account.</p>
                        </div>

                        {/* SUB-SECTION 1: CONTACT INFO */}
                        <div style={{ borderBottom: '1px solid #eee' }}>
                            <button onClick={() => toggleSection('contact')} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', background: 'none', border: 'none', cursor: 'pointer', fontSize: 16, fontWeight: 500 }}>
                                Contact Info
                                {openSection === 'contact' ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                            </button>
                            {openSection === 'contact' && (
                                <div style={{ padding: '0 24px 24px 24px' }}>
                                    <p style={{ fontSize: 14, color: '#666', marginBottom: 16 }}>Your current email is <strong>{profile.EmailAddress}</strong>.</p>
                                    <div style={{ padding: 16, background: '#f8fafc', borderRadius: 8, border: '1px dashed #ccc' }}>
                                        <h4 style={{ fontSize: 14, marginBottom: 8 }}>Add Recovery Info</h4>
                                        <p style={{ fontSize: 13, color: '#666', marginBottom: 12 }}>Add a phone number or backup email to recover your account.</p>
                                        <div style={{ display: 'flex', gap: 10 }}>
                                            <input disabled placeholder="Recovery Email or Phone" style={{ flex: 1, padding: 10, border: '1px solid #ccc', borderRadius: 6, background: '#eee' }} />
                                            <button disabled style={{ padding: '10px 20px', background: '#ccc', color: 'white', border: 'none', borderRadius: 6 }}>Save</button>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* SUB-SECTION 2: CHANGE PASSWORD */}
                        <div style={{ borderBottom: '1px solid #eee' }}>
                            <button onClick={() => toggleSection('password')} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', background: 'none', border: 'none', cursor: 'pointer', fontSize: 16, fontWeight: 500 }}>
                                Change Password
                                {openSection === 'password' ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                            </button>
                            {openSection === 'password' && (
                                <div style={{ padding: '0 24px 24px 24px' }}>
                                    {pwStatus.message && <div style={{ padding: 12, borderRadius: 6, marginBottom: 16, background: pwStatus.type === 'error' ? '#fee2e2' : '#dcfce7', color: pwStatus.type === 'error' ? '#b91c1c' : '#166534' }}>{pwStatus.message}</div>}
                                    <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 400 }}>
                                        <div><label style={{ display: 'block', fontSize: 13, color: '#666', marginBottom: 4 }}>Current Password</label><input type="password" required value={pwForm.current} onChange={e => setPwForm({ ...pwForm, current: e.target.value })} style={{ width: '100%', padding: 10, border: '1px solid #ccc', borderRadius: 6 }} /></div>
                                        <div><label style={{ display: 'block', fontSize: 13, color: '#666', marginBottom: 4 }}>New Password</label><input type="password" required value={pwForm.new} onChange={e => setPwForm({ ...pwForm, new: e.target.value })} style={{ width: '100%', padding: 10, border: '1px solid #ccc', borderRadius: 6 }} /></div>
                                        <div><label style={{ display: 'block', fontSize: 13, color: '#666', marginBottom: 4 }}>Confirm New Password</label><input type="password" required value={pwForm.confirm} onChange={e => setPwForm({ ...pwForm, confirm: e.target.value })} style={{ width: '100%', padding: 10, border: '1px solid #ccc', borderRadius: 6 }} /></div>
                                        <button type="submit" style={{ alignSelf: 'flex-start', padding: '10px 20px', background: '#2563eb', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer', marginTop: 8 }}>Update Password</button>
                                    </form>
                                </div>
                            )}
                        </div>

                        {/* SUB-SECTION 3: TWO-FACTOR AUTHENTICATION */}
                        <div style={{ borderBottom: '1px solid #eee' }}>
                            <button onClick={() => toggleSection('2fa')} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', background: 'none', border: 'none', cursor: 'pointer', fontSize: 16, fontWeight: 500 }}>
                                Two-Factor Authentication (2FA)
                                {openSection === '2fa' ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                            </button>
                            {openSection === '2fa' && (
                                <div style={{ padding: '0 24px 24px 24px' }}>
                                    <div style={{ padding: 16, background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0', maxWidth: 400 }}>
                                        <h4 style={{ fontSize: 14, marginBottom: 8 }}>Verify Identity</h4>
                                        <p style={{ fontSize: 13, color: '#666', marginBottom: 12 }}>Enter your password to enable or disable 2FA.</p>
                                        <input type="password" placeholder="Password" style={{ width: '100%', padding: 10, border: '1px solid #ccc', borderRadius: 6, marginBottom: 12 }} />
                                        <button style={{ padding: '8px 16px', background: '#2563eb', color: 'white', border: 'none', borderRadius: 6 }}>Verify</button>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* SUB-SECTION 4: MANAGE ACCOUNT */}
                        <div>
                            <button onClick={() => toggleSection('manage')} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', background: 'none', border: 'none', cursor: 'pointer', fontSize: 16, fontWeight: 500 }}>
                                Manage Account
                                {openSection === 'manage' ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                            </button>
                            {openSection === 'manage' && (
                                <div style={{ padding: '0 24px 24px 24px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 16, border: '1px solid #eee', borderRadius: 8, marginBottom: 16 }}>
                                        <div>
                                            <p style={{ fontSize: 14, fontWeight: 500, margin: 0 }}>{profile.FullNames}</p>
                                            <p style={{ fontSize: 13, color: '#666', margin: 0 }}>Account Owner</p>
                                        </div>
                                        <button style={{ padding: '6px 12px', background: '#f4f6f8', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: 500 }}>Manage</button>
                                    </div>

                                    {/* Danger Zone inside Manage Account */}
                                    <div style={{ padding: 16, background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8 }}>
                                        <h4 style={{ fontSize: 14, color: '#dc2626', marginBottom: 4 }}>Danger Zone</h4>
                                        <p style={{ fontSize: 13, color: '#991b1b', marginBottom: 12 }}>Deactivate or permanently delete this account.</p>
                                        <div style={{ display: 'flex', gap: 10 }}>
                                            <button onClick={() => alert("Deactivate requires backend logic.")} style={{ padding: '8px 16px', background: '#f59e0b', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}>Deactivate</button>
                                            <button onClick={() => alert("Delete requires backend logic.")} style={{ padding: '8px 16px', background: '#dc2626', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}>Delete Account</button>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                    </div>
                </div>
            )}
        </div>
    );
}