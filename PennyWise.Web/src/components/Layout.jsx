/* =====================================================
   FILE: src/PennyWise.Web/src/components/Layout.jsx
   PURPOSE: Fully responsive Sidebar and Header with 
            real-time window resizing support.
   ===================================================== */

import { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { setToken, api } from '../api/client';
import {
    LayoutDashboard, Receipt, PieChart, Target, Banknote, LogOut,
    UserCircle, Users, Wallet, ChevronDown, X, Lightbulb, Menu, FileText
} from 'lucide-react';

export default function Layout({ children }) {
    const navigate = useNavigate();
    const isShared = localStorage.getItem('current_env') !== 'personal';

    const [user, setUser] = useState(null);
    const [spaces, setSpaces] = useState([]);
    const [showLogoutModal, setShowLogoutModal] = useState(false);

    // Mobile state
    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

    // Listen to window resize to update isMobile in real-time
    useEffect(() => {
        const handleResize = () => {
            const mobile = window.innerWidth < 768;
            setIsMobile(mobile);
            if (!mobile) setIsMobileMenuOpen(false); // Close menu if resized to desktop
        };
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Fetch user data
    useEffect(() => {
        api.getProfile().then(res => setUser(res.user)).catch(console.error);
        api.getSharedSpaces()
            .then(res => setSpaces(res.spaces || []))
            .catch(err => {
                console.error("Layout spaces error:", err);
                setSpaces([]);
            });
    }, []);

    function handleLogout() {
        setToken(null);
        navigate('/');
    }

    const handleNavClick = () => {
        if (isMobile) setIsMobileMenuOpen(false);
    };

    const navStyle = ({ isActive }) => ({
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '12px 20px',
        color: isActive ? '#16a34a' : '#4b5563',
        background: isActive ? '#f0fdf4' : 'transparent',
        borderRadius: '8px',
        textDecoration: 'none',
        fontWeight: isActive ? 600 : 400,
        marginBottom: '4px',
        transition: 'all 0.2s'
    });

    const getInitials = (name) => {
        if (!name) return 'U';
        return name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
    };

    return (
        <div style={{ display: 'flex', minHeight: '100vh', background: '#f4f6f8', position: 'relative' }}>

            {/* MOBILE OVERLAY */}
            {isMobileMenuOpen && isMobile && (
                <div
                    onClick={() => setIsMobileMenuOpen(false)}
                    style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 40 }}
                />
            )}

            {/* SIDEBAR */}
            <div style={{
                width: '260px',
                background: 'white',
                padding: '24px 16px',
                borderRight: '1px solid #e5e7eb',
                display: 'flex',
                flexDirection: 'column',
                height: '100vh',
                position: isMobile ? 'fixed' : 'relative',
                top: 0,
                left: isMobile ? (isMobileMenuOpen ? '0' : '-260px') : '0',
                zIndex: 50,
                transition: 'left 0.3s ease'
            }}>

                {/* LOGO & CLOSE BUTTON (MOBILE) */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '32px', paddingLeft: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{ width: '36px', height: '36px', background: '#16a34a', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Wallet size={20} color="white" />
                        </div>
                        <h1 style={{ fontSize: '22px', fontWeight: 800, letterSpacing: '-0.5px', margin: 0, color: '#111827' }}>PennyWise</h1>
                    </div>
                    {isMobile && (
                        <button onClick={() => setIsMobileMenuOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                            <X size={24} color="#666" />
                        </button>
                    )}
                </div>

                <nav style={{ flex: 1, overflowY: 'auto' }}>
                    <NavLink to="/dashboard" onClick={handleNavClick} style={navStyle}><LayoutDashboard size={20} /> Dashboard</NavLink>
                    <NavLink to="/insights" onClick={handleNavClick} style={navStyle}><Lightbulb size={20} /> {isShared ? 'Shared Insights' : 'Insights'}</NavLink>
                    {!isShared && <NavLink to="/shared" onClick={handleNavClick} style={navStyle}><Users size={20} /> Shared Spaces</NavLink>}
                    <NavLink to="/transactions" onClick={handleNavClick} style={navStyle}><Receipt size={20} /> {isShared ? 'Shared Expenses' : 'Transactions'}</NavLink>
                    <NavLink to="/budgeting" onClick={handleNavClick} style={navStyle}><PieChart size={20} /> {isShared ? 'Shared Budgeting' : 'Budgeting'}</NavLink>
                    <NavLink to="/savings" onClick={handleNavClick} style={navStyle}><Target size={20} /> {isShared ? 'Shared Savings' : 'Savings Goals'}</NavLink>
                    {!isShared && <NavLink to="/income" onClick={handleNavClick} style={navStyle}><Banknote size={20} /> Income</NavLink>}

                    {/* REPORTS - Available in both Personal and Shared environments */}
                    <NavLink to="/report" onClick={handleNavClick} style={navStyle}>
                        <FileText size={20} />
                        <span>{isShared ? 'Shared Reports' : 'Reports'}</span>
                    </NavLink>

                    {!isShared && (
                        <>
                            <div style={{ height: '1px', background: '#e5e7eb', margin: '16px 12px' }}></div>
                            <NavLink to="/profile" onClick={handleNavClick} style={navStyle}><UserCircle size={20} /> Profile & Settings</NavLink>
                        </>
                    )}
                </nav>

                <button
                    onClick={() => setShowLogoutModal(true)}
                    style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 20px', background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', fontSize: '15px', fontWeight: 500 }}
                >
                    <LogOut size={20} /> Log Out
                </button>
            </div>

            {/* MAIN AREA */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>

                <header style={{ height: '70px', background: 'white', borderBottom: '1px solid #e5e7eb', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 20px', gap: '20px' }}>

                    {/* HAMBURGER MENU (MOBILE ONLY) */}
                    <div>
                        {isMobile ? (
                            <button onClick={() => setIsMobileMenuOpen(true)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                                <Menu size={24} color="#333" />
                            </button>
                        ) : (
                            <div style={{ width: 24 }}></div>
                        )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>

                        {/* ENVIRONMENT SWITCHER */}
                        <div style={{ position: 'relative' }}>
                            <select
                                value={localStorage.getItem('current_env') || 'personal'}
                                onChange={(e) => {
                                    localStorage.setItem('current_env', e.target.value);
                                    window.location.href = '/dashboard';
                                }}
                                style={{ appearance: 'none', background: '#f4f6f8', border: '1px solid #e5e7eb', padding: '8px 36px 8px 16px', borderRadius: '8px', fontSize: '14px', fontWeight: 500, cursor: 'pointer', outline: 'none' }}
                            >
                                <option value="personal">Personal</option>
                                {spaces.map(s => <option key={s.SharedSpaceID} value={s.SharedSpaceID.toString()}>{s.SpaceName}</option>)}
                            </select>
                            <ChevronDown size={16} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', color: '#666' }} />
                        </div>

                        {/* PROFILE */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: isShared ? 'default' : 'pointer' }} onClick={() => { if (!isShared) navigate('/profile'); }}>
                            <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: '#2563eb', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '15px' }}>
                                {user ? getInitials(user.FullNames) : 'U'}
                            </div>
                            <span style={{ fontSize: '14px', fontWeight: 600, color: '#333', display: isMobile ? 'none' : 'block' }}>
                                {user ? user.FullNames : 'Loading...'}
                            </span>
                        </div>
                    </div>
                </header>

                <div style={{ flex: 1, padding: isMobile ? '20px' : '30px', overflowY: 'auto' }}>
                    <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
                        {children}
                    </div>
                </div>
            </div>

            {/* LOGOUT CONFIRMATION MODAL */}
            {showLogoutModal && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20 }}>
                    <div style={{ background: 'white', padding: 30, borderRadius: 16, width: '100%', maxWidth: 400, position: 'relative', textAlign: 'center' }}>
                        <button onClick={() => setShowLogoutModal(false)} style={{ position: 'absolute', top: 16, right: 16, background: 'none', border: 'none', cursor: 'pointer', color: '#666' }}>
                            <X size={20} />
                        </button>

                        <div style={{ width: 60, height: 60, background: '#fee2e2', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px auto' }}>
                            <LogOut size={30} color="#dc2626" />
                        </div>

                        <h2 style={{ fontSize: 22, marginBottom: 8 }}>Ready to leave?</h2>
                        <p style={{ fontSize: 15, color: '#666', marginBottom: 24 }}>
                            Are you sure you want to log out of PennyWise? You will need to log back in to access your finances.
                        </p>

                        <div style={{ display: 'flex', gap: 12 }}>
                            <button onClick={() => setShowLogoutModal(false)} style={{ flex: 1, padding: 12, background: '#f4f6f8', color: '#333', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>
                                Cancel
                            </button>
                            <button onClick={handleLogout} style={{ flex: 1, padding: 12, background: '#dc2626', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>
                                Log Out
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}