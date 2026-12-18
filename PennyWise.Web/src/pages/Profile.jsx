/* =====================================================
   FILE: src/PennyWise.Web/src/pages/Profile.jsx
   PURPOSE: User Profile and fully functional Settings.
   ===================================================== */

import { useEffect, useState } from 'react';
import { api, setToken } from '../api/client';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useToast } from '../components/Toast';
import { useNavigate } from 'react-router-dom';

export default function Profile() {
    const [activeTab, setActiveTab] = useState('profile');
    const [profile, setProfile] = useState(null);
    const [openSection, setOpenSection] = useState(null);
    const { addToast } = useToast();
    const navigate = useNavigate();

    // Recovery Info state
    const [recoveryEmail, setRecoveryEmail] = useState('');
    const [recoveryPhone, setRecoveryPhone] = useState('');
    const [savingRecovery, setSavingRecovery] = useState(false);

    // Password state
    const [pwForm, setPwForm] = useState({ current: '', new: '', confirm: '' });
    const [pwStatus, setPwStatus] = useState({ type: '', message: '' });

    // 2FA state
    const [twoFaPassword, setTwoFaPassword] = useState('');
    const [twoFaLoading, setTwoFaLoading] = useState(false);

    // Confirmation modal state ('deactivate' | 'delete' | null)
    const [confirmModal, setConfirmModal] = useState(null);
    const [confirmBusy, setConfirmBusy] = useState(false);

    function loadData() {
        api.getProfile().then(p => {
            setProfile(p.user);
            setRecoveryEmail(p.user.RecoveryEmail || '');
            setRecoveryPhone(p.user.RecoveryPhone || '');
        }).catch(console.error);
    }
    useEffect(() => { loadData(); }, []);

    const toggleSection = (section) => {
        setOpenSection(openSection === section ? null : section);
    };

    async function handleSaveRecovery(e) {
        e.preventDefault();
        setSavingRecovery(true);
        try {
            await api.updateRecoveryInfo(recoveryEmail, recoveryPhone);
            addToast('Recovery info saved.', 'success');
            loadData();
        } catch (err) {
            addToast(err.message || 'Failed to save recovery info.', 'error');
        } finally {
            setSavingRecovery(false);
        }
    }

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
            addToast('Password updated successfully.', 'success');
        } catch (err) {
            setPwStatus({ type: 'error', message: err.message });
        }
    }

    async function handleToggle2FA(e) {
        e.preventDefault();
        if (!twoFaPassword) return addToast('Enter your password to verify.', 'error');
        setTwoFaLoading(true);
        try {
            const res = await api.toggleTwoFactor(twoFaPassword);
            setTwoFaPassword('');
            addToast(res.message, 'success');
            loadData();
        } catch (err) {
            addToast(err.message || 'Failed to update 2FA.', 'error');
        } finally {
            setTwoFaLoading(false);
        }
    }

    async function handleConfirmAction() {
        if (!confirmModal) return;
        setConfirmBusy(true);
        try {
            if (confirmModal === 'deactivate') {
                await api.deactivateAccount();
                addToast('Account deactivated. Logging out...', 'info');
            } else if (confirmModal === 'delete') {
                await api.requestAccountDeletion();
                addToast('Account deletion requested. Logging out...', 'info');
            }
            setConfirmModal(null);
            setTimeout(() => {
                setToken(null);
                navigate('/');
            }, 1200);
        } catch (err) {
            addToast(err.message || 'Action failed.', 'error');
        } finally {
            setConfirmBusy(false);
        }
    }

    if (!profile) return <p style={{ padding: 40 }}>Loading...</p>;

    return (
        <div>
            <h1 style={{ fontSize: 28, marginBottom: 24 }}>Profile & Settings</h1>

            {/* TOP TABS */}
            <div style={{ display: 'flex', borderBottom: '1px solid #e5e7eb', marginBottom: 24 }}>
                <button
                    onClick={() => setActiveTab('profile')}
                    style={{
                        padding: '12px 24px',
                        background: 'none',
                        border: 'none',
                        borderBottom: activeTab === 'profile' ? '2px solid #2563eb' : '2px solid transparent',
                        color: activeTab === 'profile' ? '#2563eb' : '#666',
                        fontSize: 16,
                        fontWeight: 500,
                        cursor: 'pointer'
                    }}
                >
                    Profile
                </button>
                <button
                    onClick={() => setActiveTab('settings')}
                    style={{
                        padding: '12px 24px',
                        background: 'none',
                        border: 'none',
                        borderBottom: activeTab === 'settings' ? '2px solid #2563eb' : '2px solid transparent',
                        color: activeTab === 'settings' ? '#2563eb' : '#666',
                        fontSize: 16,
                        fontWeight: 500,
                        cursor: 'pointer'
                    }}
                >
                    Settings
                </button>
            </div>

            {/* PROFILE TAB */}
            {activeTab === 'profile' && (
                <div style={{ background: 'white', padding: 24, borderRadius: 12, boxShadow: '0 2px 12px rgba(0,0,0,0.05)' }}>
                    <h2 style={{ fontSize: 18, marginBottom: 20 }}>Your Details</h2>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
                        <div>
                            <p style={{ fontSize: 13, color: '#666', marginBottom: 4 }}>Full Name</p>
                            <p style={{ fontSize: 16, fontWeight: 500 }}>{profile.FullNames}</p>
                        </div>
                        <div>
                            <p style={{ fontSize: 13, color: '#666', marginBottom: 4 }}>Email Address</p>
                            <p style={{ fontSize: 16, fontWeight: 500 }}>{profile.EmailAddress}</p>
                        </div>
                        <div>
                            <p style={{ fontSize: 13, color: '#666', marginBottom: 4 }}>Member Since</p>
                            <p style={{ fontSize: 16, fontWeight: 500 }}>
                                {new Date(profile.CreatedAt).toLocaleDateString('en-ZA', {
                                    day: 'numeric',
                                    month: 'long',
                                    year: 'numeric'
                                })}
                            </p>
                        </div>
                        <div>
                            <p style={{ fontSize: 13, color: '#666', marginBottom: 4 }}>Account Status</p>
                            <p style={{ fontSize: 16, fontWeight: 500 }}>{profile.AccountStatus || 'Active'}</p>
                        </div>
                    </div>
                </div>
            )}

            {/* SETTINGS TAB */}
            {activeTab === 'settings' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                    <div style={{ background: 'white', borderRadius: 12, boxShadow: '0 2px 12px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
                        <div style={{ padding: '20px 24px', borderBottom: '1px solid #eee' }}>
                            <h2 style={{ fontSize: 20, margin: 0 }}>Security & Login</h2>
                            <p style={{ fontSize: 14, color: '#666', margin: '4px 0 0 0' }}>Manage how you log in and secure your account.</p>
                        </div>

                        {/* 1. CONTACT INFO */}
                        <div style={{ borderBottom: '1px solid #eee' }}>
                            <button onClick={() => toggleSection('contact')} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', background: 'none', border: 'none', cursor: 'pointer', fontSize: 16, fontWeight: 500 }}>
                                Contact Info
                                {openSection === 'contact' ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                            </button>
                            {openSection === 'contact' && (
                                <div style={{ padding: '0 24px 24px 24px' }}>
                                    <p style={{ fontSize: 14, color: '#666', marginBottom: 16 }}>
                                        Primary email: <strong>{profile.EmailAddress}</strong>
                                    </p>
                                    <form onSubmit={handleSaveRecovery} style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 400 }}>
                                        <div>
                                            <label style={{ display: 'block', fontSize: 13, color: '#666', marginBottom: 4 }}>Backup / Recovery Email</label>
                                            <input
                                                type="email"
                                                value={recoveryEmail}
                                                onChange={e => setRecoveryEmail(e.target.value)}
                                                placeholder="backup@example.com"
                                                style={{ width: '100%', padding: 10, border: '1px solid #ccc', borderRadius: 6 }}
                                            />
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: 13, color: '#666', marginBottom: 4 }}>Recovery Phone</label>
                                            <input
                                                type="tel"
                                                value={recoveryPhone}
                                                onChange={e => setRecoveryPhone(e.target.value)}
                                                placeholder="+27 82 123 4567"
                                                style={{ width: '100%', padding: 10, border: '1px solid #ccc', borderRadius: 6 }}
                                            />
                                        </div>
                                        <button type="submit" disabled={savingRecovery} style={{ alignSelf: 'flex-start', padding: '10px 20px', background: '#2563eb', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer', marginTop: 4, opacity: savingRecovery ? 0.6 : 1 }}>
                                            {savingRecovery ? 'Saving...' : 'Save Recovery Info'}
                                        </button>
                                    </form>
                                </div>
                            )}
                        </div>

                        {/* 2. CHANGE PASSWORD */}
                        <div style={{ borderBottom: '1px solid #eee' }}>
                            <button onClick={() => toggleSection('password')} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', background: 'none', border: 'none', cursor: 'pointer', fontSize: 16, fontWeight: 500 }}>
                                Change Password
                                {openSection === 'password' ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                            </button>
                            {openSection === 'password' && (
                                <div style={{ padding: '0 24px 24px 24px' }}>
                                    {pwStatus.message && (
                                        <div style={{ padding: 12, borderRadius: 6, marginBottom: 16, background: pwStatus.type === 'error' ? '#fee2e2' : '#dcfce7', color: pwStatus.type === 'error' ? '#b91c1c' : '#166534' }}>
                                            {pwStatus.message}
                                        </div>
                                    )}
                                    <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 400 }}>
                                        <div>
                                            <label style={{ display: 'block', fontSize: 13, color: '#666', marginBottom: 4 }}>Current Password</label>
                                            <input type="password" required value={pwForm.current} onChange={e => setPwForm({ ...pwForm, current: e.target.value })} style={{ width: '100%', padding: 10, border: '1px solid #ccc', borderRadius: 6 }} />
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: 13, color: '#666', marginBottom: 4 }}>New Password</label>
                                            <input type="password" required value={pwForm.new} onChange={e => setPwForm({ ...pwForm, new: e.target.value })} style={{ width: '100%', padding: 10, border: '1px solid #ccc', borderRadius: 6 }} />
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: 13, color: '#666', marginBottom: 4 }}>Confirm New Password</label>
                                            <input type="password" required value={pwForm.confirm} onChange={e => setPwForm({ ...pwForm, confirm: e.target.value })} style={{ width: '100%', padding: 10, border: '1px solid #ccc', borderRadius: 6 }} />
                                        </div>
                                        <button type="submit" style={{ alignSelf: 'flex-start', padding: '10px 20px', background: '#2563eb', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer', marginTop: 8 }}>
                                            Update Password
                                        </button>
                                    </form>
                                </div>
                            )}
                        </div>

                        {/* 3. TWO-FACTOR AUTHENTICATION */}
                        <div style={{ borderBottom: '1px solid #eee' }}>
                            <button onClick={() => toggleSection('2fa')} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', background: 'none', border: 'none', cursor: 'pointer', fontSize: 16, fontWeight: 500 }}>
                                Two-Factor Authentication (2FA)
                                {openSection === '2fa' ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                            </button>
                            {openSection === '2fa' && (
                                <div style={{ padding: '0 24px 24px 24px' }}>
                                    <div style={{ padding: 16, background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0', maxWidth: 420 }}>
                                        <h4 style={{ fontSize: 15, marginBottom: 6 }}>
                                            2FA Status: {profile.TwoFactorEnabled ? <span style={{ color: '#16a34a' }}>Enabled</span> : <span style={{ color: '#666' }}>Disabled</span>}
                                        </h4>
                                        <p style={{ fontSize: 13, color: '#666', marginBottom: 12 }}>
                                            Enter your password to {profile.TwoFactorEnabled ? 'disable' : 'enable'} Two-Factor Authentication.
                                        </p>
                                        <form onSubmit={handleToggle2FA} style={{ display: 'flex', gap: 10 }}>
                                            <input
                                                type="password"
                                                required
                                                placeholder="Password"
                                                value={twoFaPassword}
                                                onChange={e => setTwoFaPassword(e.target.value)}
                                                style={{ flex: 1, padding: 10, border: '1px solid #ccc', borderRadius: 6 }}
                                            />
                                            <button type="submit" disabled={twoFaLoading} style={{ padding: '10px 16px', background: profile.TwoFactorEnabled ? '#dc2626' : '#2563eb', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer', opacity: twoFaLoading ? 0.6 : 1 }}>
                                                {twoFaLoading ? 'Wait...' : profile.TwoFactorEnabled ? 'Disable 2FA' : 'Enable 2FA'}
                                            </button>
                                        </form>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* 4. MANAGE ACCOUNT */}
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
                                            <p style={{ fontSize: 13, color: '#666', margin: 0 }}>Account Owner · Status: {profile.AccountStatus || 'Active'}</p>
                                        </div>
                                    </div>

                                    <div style={{ padding: 16, background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8 }}>
                                        <h4 style={{ fontSize: 14, color: '#dc2626', marginBottom: 4 }}>Danger Zone</h4>
                                        <p style={{ fontSize: 13, color: '#991b1b', marginBottom: 12 }}>
                                            Deactivate or permanently delete this account.
                                        </p>
                                        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                                            <button onClick={() => setConfirmModal('deactivate')} style={{ padding: '8px 16px', background: '#f59e0b', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
                                                Deactivate
                                            </button>
                                            <button onClick={() => setConfirmModal('delete')} style={{ padding: '8px 16px', background: '#dc2626', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
                                                Delete Account
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* CENTERED CONFIRMATION MODAL */}
            {confirmModal && (
                <div style={{
                    position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    zIndex: 1000, padding: 20
                }}>
                    <div style={{
                        background: 'white', padding: 30, borderRadius: 16,
                        width: '100%', maxWidth: 420, textAlign: 'center',
                        position: 'relative', boxShadow: '0 10px 30px rgba(0,0,0,0.2)'
                    }}>
                        <h2 style={{ fontSize: 22, marginBottom: 8, color: '#111' }}>
                            {confirmModal === 'delete' ? 'Delete your account?' : 'Deactivate your account?'}
                        </h2>
                        <p style={{ fontSize: 15, color: '#666', marginBottom: 24 }}>
                            {confirmModal === 'delete'
                                ? 'This will request permanent deletion of your PennyWise account and personal data. This cannot be undone.'
                                : 'Your account will be deactivated and you will be logged out. You can reactivate it later by logging back in.'}
                        </p>
                        <div style={{ display: 'flex', gap: 12 }}>
                            <button
                                disabled={confirmBusy}
                                onClick={() => setConfirmModal(null)}
                                style={{
                                    flex: 1, padding: 12, background: '#f4f6f8',
                                    color: '#333', border: 'none', borderRadius: 8,
                                    cursor: 'pointer', fontWeight: 600
                                }}
                            >
                                Cancel
                            </button>
                            <button
                                disabled={confirmBusy}
                                onClick={handleConfirmAction}
                                style={{
                                    flex: 1, padding: 12,
                                    background: confirmModal === 'delete' ? '#dc2626' : '#f59e0b',
                                    color: 'white', border: 'none', borderRadius: 8,
                                    cursor: 'pointer', fontWeight: 600,
                                    opacity: confirmBusy ? 0.6 : 1
                                }}
                            >
                                {confirmBusy ? 'Processing...' : confirmModal === 'delete' ? 'Yes, Delete' : 'Yes, Deactivate'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}