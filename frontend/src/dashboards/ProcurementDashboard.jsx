import { useState } from 'react';
import { PackageSearch } from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import MaterialReportPanel from '../components/MaterialReportPanel';
import MaterialReportsBoard from '../components/MaterialReportsBoard';

const ProcurementDashboard = () => {
  const [tab, setTab] = useState('prepare'); // 'prepare' | 'reports'

  const tabs = [
    { key: 'prepare', label: 'Material Report' },
    { key: 'reports', label: 'All Reports' },
  ];

  return (
    <DashboardLayout title="Procurement Portal" subtitle="Review execution reports and prepare material reports" icon={PackageSearch}>
      <div className="flex gap-2 mb-5">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className="px-4 py-2 rounded-lg text-sm font-medium transition"
            style={
              tab === t.key
                ? { background: 'var(--accent)', color: '#fff' }
                : { background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)' }
            }
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'prepare' ? (
        <MaterialReportPanel />
      ) : (
        <MaterialReportsBoard emptyText="No reports received yet." />
      )}
    </DashboardLayout>
  );
};

export default ProcurementDashboard;