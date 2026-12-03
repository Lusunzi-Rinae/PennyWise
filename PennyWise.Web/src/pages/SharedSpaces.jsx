/* =====================================================
   FILE: src/PennyWise.Web/src/pages/SharedSpaces.jsx
   PURPOSE: Create, Join, and Invite to Shared Spaces.
   ===================================================== */

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { Users, Plus, Mail, X, LogIn } from 'lucide-react';

export default function SharedSpaces() {
    const navigate = useNavigate();
    const isShared = localStorage.getItem('current_env') !== 'personal';

    const [spaces, setSpaces] = useState([]);
    const [newSpace, setNewSpace] = useState('');
    const [joinCode, setJoinCode] = useState('');
    const [loading, setLoading] = useState(true);

    // Modal state
    const [inviteModal, setInviteModal] = useState({ open: false, spaceId: null, spaceName: '' });
    const [inviteEmail, setInviteEmail] = useState('');
    const [inviteStatus, setInviteStatus] = useState({ type: '', message: '' });

    // This single useEffect handles both the bouncer and the data loading
    useEffect(() => {
        // BOUNCER: If in shared mode, don't show this page
        if (isShared) {
            navigate('/dashboard');
            return;
        }

        api.getSharedSpaces().then(d => {
            setSpaces(d.spaces);
            setLoading(false);
        }).catch(console.error);
    }, [isShared, navigate]);

    async function handleCreate(e) {
        e.preventDefault();
        try {
            await api.createSharedSpace(newSpace);
            setNewSpace('');
            // Reload the list of spaces
            api.getSharedSpaces().then(d => setSpaces(d.spaces));
        } catch (err) { alert(err.message); }
    }

    async function handleJoin(e) {
        e.preventDefault();
        try {
            const res = await api.joinSharedSpace(joinCode);
            alert(res.message);
            setJoinCode('');
            // Reload the list of spaces
            api.getSharedSpaces().then(d => setSpaces(d.spaces));
        } catch (err) { alert(err.message); }
    }

    function openInviteModal(space) {
        setInviteModal({ open: true, spaceId: space.SharedSpaceID, spaceName: space.SpaceName });
        setInviteEmail('');
        setInviteStatus({ type: '', message: '' });
    }

    async function handleSendInvite(e) {
        e.preventDefault();
        setInviteStatus({ type: '', message: '' });
        try {
            const res = await api.sendSharedSpaceInvite(inviteModal.spaceId, inviteEmail);
            setInviteStatus({ type: 'success', message: res.message });
            setInviteEmail('');
        } catch (err) {
            setInviteStatus({ type: 'error', message: err.message });
        }
    }

    if (loading) return <p style={{ padding: 40 }}>Loading...</p>;

    return (
        <div>
            <h1 style={{ fontSize: 28, marginBottom: 24 }}>Shared Spaces</h1>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
                {/* CREATE SPACE */}
                <div style={{ background: 'white', padding: 24, borderRadius: 12, boxShadow: '0 2px 12px rgba(0,0,0,0.05)' }}>
                    <h2 style={{ fontSize: 18, marginBottom: 8 }}>Create a Space</h2>
                    <p style={{ fontSize: 14, color: '#666', marginBottom: 16 }}>Start a new household.</p>
                    <form onSubmit={handleCreate} style={{ display: 'flex', gap: 12 }}>
                        <input required value={newSpace} onChange={e => setNewSpace(e.target.value)} placeholder="e.g. Smith Household" style={{ flex: 1, padding: 12, border: '1px solid #ccc', borderRadius: 8 }} />
                        <button type="submit" style={{ padding: '12px 24px', background: '#16a34a', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>Create</button>
                    </form>
                </div>

                {/* JOIN SPACE */}
                <div style={{ background: 'white', padding: 24, borderRadius: 12, boxShadow: '0 2px 12px rgba(0,0,0,0.05)' }}>
                    <h2 style={{ fontSize: 18, marginBottom: 8 }}>Join a Space</h2>
                    <p style={{ fontSize: 14, color: '#666', marginBottom: 16 }}>Have an invite code? Enter it here.</p>
                    <form onSubmit={handleJoin} style={{ display: 'flex', gap: 12 }}>
                        <input required value={joinCode} onChange={e => setJoinCode(e.target.value)} placeholder="e.g. A1B2C3D4" style={{ flex: 1, padding: 12, border: '1px solid #ccc', borderRadius: 8, textTransform: 'uppercase' }} />
                        <button type="submit" style={{ padding: '12px 24px', background: '#2563eb', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
                            <LogIn size={18} /> Join
                        </button>
                    </form>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                {spaces.map(space => (
                    <div key={space.SharedSpaceID} style={{ background: 'white', padding: 24, borderRadius: 12, boxShadow: '0 2px 12px rgba(0,0,0,0.05)', border: '1px solid #e5e7eb', display: 'flex', flexDirection: 'column', gap: 16 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <div style={{ width: 48, height: 48, background: '#eff6ff', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <Users size={24} color="#2563eb" />
                            </div>
                            <div>
                                <h3 style={{ fontSize: 18, margin: 0 }}>{space.SpaceName}</h3>
                                <p style={{ fontSize: 13, color: '#666', margin: 0 }}>Created {new Date(space.CreatedAt).toLocaleDateString()}</p>
                            </div>
                        </div>
                        <button onClick={() => openInviteModal(space)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 10, background: '#f0fdf4', color: '#16a34a', border: '1px solid #bbf7d0', borderRadius: 6, cursor: 'pointer', fontWeight: 600 }}>
                            <Mail size={16} /> Invite by Email
                        </button>
                    </div>
                ))}
            </div>

            {/* INVITE MODAL */}
            {inviteModal.open && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
                    <div style={{ background: 'white', padding: 30, borderRadius: 16, width: '100%', maxWidth: 400, position: 'relative' }}>
                        <button onClick={() => setInviteModal({ open: false })} style={{ position: 'absolute', top: 16, right: 16, background: 'none', border: 'none', cursor: 'pointer', color: '#666' }}><X size={20} /></button>

                        <h2 style={{ fontSize: 20, marginBottom: 8 }}>Invite to {inviteModal.spaceName}</h2>
                        <p style={{ fontSize: 14, color: '#666', marginBottom: 20 }}>Enter the email address of the person you want to invite.</p>

                        {inviteStatus.message && (
                            <div style={{ padding: 12, borderRadius: 6, marginBottom: 16, background: inviteStatus.type === 'error' ? '#fee2e2' : '#dcfce7', color: inviteStatus.type === 'error' ? '#b91c1c' : '#166534' }}>
                                {inviteStatus.message}
                            </div>
                        )}

                        <form onSubmit={handleSendInvite} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            <input
                                type="email" required placeholder="partner@example.com"
                                value={inviteEmail} onChange={e => setInviteEmail(e.target.value)}
                                style={{ padding: 12, border: '1px solid #ccc', borderRadius: 8 }}
                            />
                            <button type="submit" style={{ padding: '12px', background: '#16a34a', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>
                                Send Invitation
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}