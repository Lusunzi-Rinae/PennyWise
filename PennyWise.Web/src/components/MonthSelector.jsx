/* =====================================================
   FILE: src/PennyWise.Web/src/components/MonthSelector.jsx
   PURPOSE: Reusable < and > buttons to change the month.
   ===================================================== */

import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function MonthSelector({ selectedMonth, onChange }) {
    const [year, month] = selectedMonth.split('-').map(Number);

    // Format the display (e.g. "December 2026")
    const date = new Date(year, month - 1, 1);
    const label = date.toLocaleDateString('en-ZA', { month: 'long', year: 'numeric' });

    const handlePrev = () => {
        const newDate = new Date(year, month - 2, 1);
        onChange(`${newDate.getFullYear()}-${String(newDate.getMonth() + 1).padStart(2, '0')}`);
    };

    const handleNext = () => {
        // Prevent going into the future
        const today = new Date();
        const currentMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
        if (selectedMonth >= currentMonth) return;

        const newDate = new Date(year, month, 1);
        onChange(`${newDate.getFullYear()}-${String(newDate.getMonth() + 1).padStart(2, '0')}`);
    };

    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'white', padding: '6px 12px', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
            <button onClick={handlePrev} style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
                <ChevronLeft size={20} color="#333" />
            </button>
            <span style={{ fontSize: '14px', fontWeight: 600, color: '#333', minWidth: '120px', textAlign: 'center' }}>
                {label}
            </span>
            <button onClick={handleNext} style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', opacity: 1 }}>
                <ChevronRight size={20} color="#333" />
            </button>
        </div>
    );
}