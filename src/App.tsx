/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  Container, 
  CheckCircle, 
  Truck, 
  Receipt, 
  LogOut, 
  User, 
  Plus, 
  Search,
  History,
  ShieldCheck,
  FileText,
  AlertCircle,
  Menu,
  X,
  ChevronRight,
  Download,
  Grid,
  StickyNote,
  BarChart3,
  PieChart as PieChartIcon,
  Bell,
  Ship
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line
} from 'recharts';

// --- Types ---

type Role = 'ROLE_CLIENT' | 'ROLE_BROAD_ICD_ADMIN' | 'ROLE_BROAD_ICD_OPERATIONS' | 'ROLE_SHIPPING_LINE' | 'ROLE_TRA_CUSTOMS' | 'ROLE_PORT_AUTHORITY' | 'ROLE_FINANCE' | 'ROLE_INTERCHANGE';

interface UserData {
  id: number;
  username: string;
  role: Role;
  full_name: string;
}

interface ContainerData {
  id: number;
  container_number: string;
  size: string;
  type: string;
  status: string;
  bl_number: string;
  vessel_name: string;
  voyage: string;
  cargo_type: string;
  nomination_type: string;
  gate_in_date: string | null;
  gate_out_date: string | null;
  verification_status: string;
  verification_remarks: string | null;
  billing_status: string;
  delivery_status: string;
  yard_location: string | null;
  notes: string | null;
}

interface AuditLog {
  id: number;
  full_name: string;
  role: string;
  action: string;
  details: string;
  timestamp: string;
}

interface TransferData {
  id: number;
  container_id: number;
  container_number: string;
  size: string;
  type: string;
  request_type: string;
  status: string;
  requested_at: string;
}

// --- Components ---

interface SidebarItemProps {
  icon: any;
  label: string;
  active: boolean;
  onClick: () => void;
}

const SidebarItem: React.FC<SidebarItemProps> = ({ icon: Icon, label, active, onClick }) => (
  <button
    onClick={onClick}
    className={`w-full flex items-center gap-3 px-4 py-3 text-sm font-medium transition-colors ${
      active 
        ? 'bg-zinc-900 text-white border-r-2 border-white' 
        : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
    }`}
  >
    <Icon size={18} />
    {label}
  </button>
);

const Card = ({ children, title, subtitle }: { children: React.ReactNode, title?: string, subtitle?: string }) => (
  <div className="bg-white border border-zinc-200 rounded-lg shadow-sm overflow-hidden">
    {(title || subtitle) && (
      <div className="px-6 py-4 border-bottom border-zinc-100 bg-zinc-50/50">
        {title && <h3 className="text-sm font-semibold text-zinc-900 uppercase tracking-wider">{title}</h3>}
        {subtitle && <p className="text-xs text-zinc-500 mt-1 italic font-serif">{subtitle}</p>}
      </div>
    )}
    <div className="p-6">{children}</div>
  </div>
);

const Badge = ({ status }: { status: string }) => {
  const getColors = () => {
    switch (status.toLowerCase()) {
      case 'approved':
      case 'verified':
      case 'paid':
      case 'delivered':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'pending':
      case 'gated in':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'rejected':
      case 'unpaid':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      default:
        return 'bg-zinc-50 text-zinc-700 border-zinc-200';
    }
  };

  return (
    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-tighter border ${getColors()}`}>
      {status}
    </span>
  );
};

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<UserData | null>(null);
  const [activeTab, setActiveTab] = useState('Dashboard');
  const [containers, setContainers] = useState<ContainerData[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [transfers, setTransfers] = useState<TransferData[]>([]);
  const [usersList, setUsersList] = useState<UserData[]>([]);
  const [systemModules, setSystemModules] = useState<any[]>([]);
  const [reportData, setReportData] = useState<any>({ inventory: [], gate: { gateIn: [], gateOut: [] }, revenue: { port: 0, icd: 0 } });
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [containerFilter, setContainerFilter] = useState('All');
  const [selectedContainerForNotes, setSelectedContainerForNotes] = useState<ContainerData | null>(null);
  const [notesText, setNotesText] = useState('');

  // Form states
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [gateInForm, setGateInForm] = useState({
    container_number: '',
    size: '20',
    type: 'GP',
    bl_number: '',
    vessel_name: '',
    voyage: '',
    cargo_type: 'FCL',
    nomination_type: 'Standard',
    nomination_letter_url: ''
  });

  useEffect(() => {
    if (user) {
      fetchContainers();
      fetchLogs();
      fetchTransfers();
      fetchReports();
      if (user.role === 'ROLE_BROAD_ICD_ADMIN') {
        fetchUsers();
        fetchSystemModules();
      }
    }
  }, [user]);

  const fetchUsers = async () => {
    const res = await fetch('/api/users');
    const data = await res.json();
    setUsersList(data);
  };

  const fetchSystemModules = async () => {
    const res = await fetch('/api/system/modules');
    const data = await res.json();
    setSystemModules(data);
  };

  const fetchReports = async () => {
    const [inv, gate, rev] = await Promise.all([
      fetch('/api/reports/inventory').then(r => r.json()),
      fetch('/api/reports/gate').then(r => r.json()),
      fetch('/api/reports/revenue').then(r => r.json())
    ]);
    setReportData({ inventory: inv, gate, revenue: rev });
  };

  const fetchContainers = async () => {
    const res = await fetch('/api/containers');
    const data = await res.json();
    setContainers(data);
  };

  const fetchLogs = async () => {
    const res = await fetch('/api/logs');
    const data = await res.json();
    setLogs(data);
  };

  const fetchTransfers = async () => {
    const res = await fetch('/api/transfers');
    const data = await res.json();
    setTransfers(data);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loginForm)
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data);
      } else {
        alert('Invalid credentials');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGateIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/containers/nominate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...gateInForm, user_id: user?.id })
    });
    if (res.ok) {
      alert('Nomination Submitted Successfully');
      setGateInForm({
        container_number: '',
        size: '20',
        type: 'GP',
        bl_number: '',
        vessel_name: '',
        voyage: '',
        cargo_type: 'FCL',
        nomination_type: 'Standard',
        nomination_letter_url: ''
      });
      fetchContainers();
      fetchReports();
      setActiveTab('Containers');
    }
  };

  const handleAction = async (endpoint: string, body: any) => {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, user_id: user?.id })
    });
    if (res.ok) {
      fetchContainers();
      fetchLogs();
    }
  };

  const handleVerify = async (id: number, status: 'Approved' | 'Rejected') => {
    const remarks = prompt('Enter verification remarks:');
    const res = await fetch('/api/containers/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status, remarks, user_id: user?.id })
    });
    if (res.ok) {
      fetchContainers();
      fetchLogs();
    }
  };

  const handleBilling = async (id: number) => {
    const amount = prompt('Enter billing amount:');
    if (!amount) return;
    const res = await fetch('/api/containers/billing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, amount: parseFloat(amount), type: 'Proforma', user_id: user?.id })
    });
    if (res.ok) {
      fetchContainers();
      fetchLogs();
    }
  };

  const handlePayment = async (id: number) => {
    const res = await fetch('/api/containers/pay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, user_id: user?.id })
    });
    if (res.ok) {
      fetchContainers();
      fetchLogs();
    }
  };

  const handleDelivery = async (id: number) => {
    const res = await fetch('/api/containers/delivery', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, user_id: user?.id })
    });
    if (res.ok) {
      fetchContainers();
      fetchLogs();
    }
  };

  const handleTransferRequest = async (container_id: number) => {
    const type = prompt('Enter transfer type (e.g. Yard to Port):');
    if (!type) return;
    const res = await fetch('/api/transfers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ container_id, request_type: type, user_id: user?.id })
    });
    if (res.ok) {
      fetchTransfers();
      fetchLogs();
      alert('Transfer request created');
    }
  };

  const handleTransferUpdate = async (id: number, status: string) => {
    const res = await fetch('/api/transfers/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status, user_id: user?.id })
    });
    if (res.ok) {
      fetchTransfers();
      fetchLogs();
    }
  };

  const handleYardMove = async (id: number) => {
    const location = prompt('Enter new yard location (e.g. A-01-01):');
    if (!location) return;
    const res = await fetch('/api/containers/yard-move', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, yard_location: location, user_id: user?.id })
    });
    if (res.ok) {
      fetchContainers();
      fetchLogs();
    }
  };

  const handleNotesUpdate = async () => {
    if (!selectedContainerForNotes) return;
    const res = await fetch('/api/containers/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: selectedContainerForNotes.id, notes: notesText, user_id: user?.id })
    });
    if (res.ok) {
      fetchContainers();
      fetchLogs();
      setSelectedContainerForNotes(null);
    }
  };

  const exportToCSV = (data: any[], filename: string) => {
    if (data.length === 0) return;
    
    const headers = Object.keys(data[0]);
    const csvRows = [
      headers.join(','),
      ...data.map(row => 
        headers.map(header => {
          const val = row[header];
          const escaped = ('' + val).replace(/"/g, '""');
          return `"${escaped}"`;
        }).join(',')
      )
    ];
    
    const csvString = csvRows.join('\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${filename}_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredContainers = containers.filter(c => {
    if (activeTab === 'Yard') return c.status !== 'Gated Out';
    if (containerFilter === 'All') return true;
    if (containerFilter === 'Pending Verification') return c.verification_status === 'Pending';
    if (containerFilter === 'Unpaid') return c.billing_status === 'Unpaid';
    if (containerFilter === 'Ready for Delivery') return c.billing_status === 'Paid' && c.verification_status === 'Approved' && c.status !== 'Gated Out';
    return true;
  });

  if (!user) {
    return (
      <div className="min-h-screen bg-zinc-100 flex items-center justify-center p-4 font-sans">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <div className="bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden">
            <div className="p-8 bg-zinc-900 text-white text-center">
              <h1 className="text-3xl font-bold tracking-tighter uppercase italic font-serif">Broad ICD</h1>
              <p className="text-zinc-400 text-xs mt-2 uppercase tracking-widest">Management System v1.0</p>
            </div>
            <form onSubmit={handleLogin} className="p-8 space-y-6">
              <div>
                <label className="block text-[10px] font-bold uppercase text-zinc-500 tracking-widest mb-2">Username</label>
                <input
                  type="text"
                  required
                  className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-lg focus:ring-2 focus:ring-zinc-900 outline-none transition-all font-mono text-sm"
                  value={loginForm.username}
                  onChange={e => setLoginForm({ ...loginForm, username: e.target.value })}
                  placeholder="admin, ops, verify..."
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-zinc-500 tracking-widest mb-2">Password</label>
                <input
                  type="password"
                  required
                  className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-lg focus:ring-2 focus:ring-zinc-900 outline-none transition-all font-mono text-sm"
                  value={loginForm.password}
                  onChange={e => setLoginForm({ ...loginForm, password: e.target.value })}
                  placeholder="••••••••"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-zinc-900 text-white py-4 rounded-lg font-bold uppercase tracking-widest hover:bg-zinc-800 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? 'Authenticating...' : 'Access System'}
                <ChevronRight size={18} />
              </button>
              <div className="text-center">
                <p className="text-[10px] text-zinc-400 uppercase tracking-widest">Secure Role-Based Access Only</p>
              </div>
            </form>
          </div>
        </motion.div>
      </div>
    );
  }

  const menuItems = [
    { label: 'Dashboard', icon: LayoutDashboard, roles: ['ROLE_CLIENT', 'ROLE_BROAD_ICD_ADMIN', 'ROLE_BROAD_ICD_OPERATIONS', 'ROLE_SHIPPING_LINE', 'ROLE_TRA_CUSTOMS', 'ROLE_PORT_AUTHORITY', 'ROLE_FINANCE', 'ROLE_INTERCHANGE'] },
    { label: 'Nomination', icon: Plus, roles: ['ROLE_CLIENT', 'ROLE_BROAD_ICD_ADMIN'] },
    { 
      label: 'Containers', 
      icon: Container, 
      roles: ['ROLE_CLIENT', 'ROLE_BROAD_ICD_ADMIN', 'ROLE_BROAD_ICD_OPERATIONS', 'ROLE_SHIPPING_LINE', 'ROLE_TRA_CUSTOMS', 'ROLE_PORT_AUTHORITY', 'ROLE_FINANCE', 'ROLE_INTERCHANGE'],
      children: [
        { label: 'All Containers', tab: 'Containers' },
        { label: 'Yard Management', tab: 'Yard', roles: ['ROLE_BROAD_ICD_ADMIN', 'ROLE_BROAD_ICD_OPERATIONS'] }
      ]
    },
    { label: 'Port Ops', icon: Truck, roles: ['ROLE_PORT_AUTHORITY', 'ROLE_FINANCE', 'ROLE_BROAD_ICD_ADMIN'] },
    { label: 'Shipping', icon: Ship, roles: ['ROLE_SHIPPING_LINE', 'ROLE_BROAD_ICD_ADMIN'] },
    { label: 'TANCIS', icon: FileText, roles: ['ROLE_BROAD_ICD_OPERATIONS', 'ROLE_BROAD_ICD_ADMIN'] },
    { label: 'Transport', icon: Truck, roles: ['ROLE_BROAD_ICD_OPERATIONS', 'ROLE_BROAD_ICD_ADMIN'] },
    { label: 'Customs', icon: ShieldCheck, roles: ['ROLE_TRA_CUSTOMS', 'ROLE_BROAD_ICD_ADMIN'] },
    { label: 'Billing', icon: Receipt, roles: ['ROLE_FINANCE', 'ROLE_BROAD_ICD_ADMIN'] },
    { label: 'Interchange', icon: Truck, roles: ['ROLE_INTERCHANGE', 'ROLE_BROAD_ICD_ADMIN'] },
    { label: 'Delivery', icon: CheckCircle, roles: ['ROLE_INTERCHANGE', 'ROLE_BROAD_ICD_ADMIN'] },
    { label: 'Reporting', icon: BarChart3, roles: ['ROLE_BROAD_ICD_ADMIN', 'ROLE_FINANCE'] },
    { label: 'Users', icon: User, roles: ['ROLE_BROAD_ICD_ADMIN'] },
    { label: 'Modules', icon: Grid, roles: ['ROLE_BROAD_ICD_ADMIN'] },
    { label: 'Audit Logs', icon: History, roles: ['ROLE_BROAD_ICD_ADMIN'] },
    { label: 'Help & Support', icon: AlertCircle, roles: ['ROLE_CLIENT', 'ROLE_BROAD_ICD_ADMIN', 'ROLE_BROAD_ICD_OPERATIONS', 'ROLE_SHIPPING_LINE', 'ROLE_TRA_CUSTOMS', 'ROLE_PORT_AUTHORITY', 'ROLE_FINANCE', 'ROLE_INTERCHANGE'] },
  ];

  const filteredMenu = menuItems.filter(item => {
    if (!user?.role) return false;
    const userRole = user.role.toString().toUpperCase().trim();
    return item.roles.some(r => r.toUpperCase().trim() === userRole);
  });

  return (
    <div className="min-h-screen bg-[#F5F5F4] flex font-sans text-zinc-900">
      {/* Sidebar */}
      <aside className={`${sidebarOpen ? 'w-64' : 'w-0'} bg-zinc-900 transition-all duration-300 overflow-hidden flex flex-col border-r border-zinc-800`}>
        <div className="p-6 border-b border-zinc-800">
          <h2 className="text-white font-bold text-xl tracking-tighter italic font-serif">BROAD ICD</h2>
          <p className="text-zinc-500 text-[10px] uppercase tracking-widest mt-1">Operations Hub</p>
        </div>
        <nav className="flex-1 py-4 overflow-y-auto">
          {filteredMenu.map(item => (
            <div key={item.label}>
              <SidebarItem
                icon={item.icon}
                label={item.label}
                active={activeTab === item.label || (item.children?.some(c => c.tab === activeTab))}
                onClick={() => !item.children && setActiveTab(item.label)}
              />
              {item.children && (
                <div className="bg-zinc-950/50 py-1">
                  {item.children.filter(child => !child.roles || child.roles.includes(user.role)).map(child => (
                    <button
                      key={child.label}
                      onClick={() => setActiveTab(child.tab)}
                      className={`w-full flex items-center gap-3 pl-12 pr-4 py-2 text-[11px] font-bold uppercase tracking-widest transition-colors ${
                        activeTab === child.tab 
                          ? 'text-white' 
                          : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      {child.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>
        <div className="p-4 border-t border-zinc-800">
          <div className="flex items-center gap-3 px-4 py-3 bg-zinc-800/50 rounded-lg mb-4">
            <div className="w-8 h-8 rounded-full bg-zinc-700 flex items-center justify-center text-white font-bold text-xs">
              {user.username[0].toUpperCase()}
            </div>
            <div className="overflow-hidden">
              <p className="text-white text-xs font-bold truncate">{user.full_name}</p>
              <p className="text-zinc-500 text-[10px] uppercase truncate">{user.role}</p>
            </div>
          </div>
          <button
            onClick={() => setUser(null)}
            className="w-full flex items-center gap-3 px-4 py-3 text-xs font-bold text-rose-400 hover:text-rose-300 hover:bg-rose-900/20 rounded-lg transition-colors uppercase tracking-widest"
          >
            <LogOut size={16} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Header */}
        <header className="h-16 bg-white border-b border-zinc-200 flex items-center justify-between px-6 shrink-0">
          <div className="flex items-center gap-4">
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="text-zinc-500 hover:text-zinc-900">
              {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <h1 className="text-sm font-bold uppercase tracking-widest text-zinc-400">
              {activeTab} <span className="mx-2 text-zinc-200">/</span> <span className="text-zinc-900">{user.role}</span>
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" size={16} />
              <input
                type="text"
                placeholder="Search container..."
                className="pl-10 pr-4 py-2 bg-zinc-50 border border-zinc-200 rounded-full text-xs outline-none focus:ring-1 focus:ring-zinc-900 w-64"
              />
            </div>
          </div>
        </header>

        {/* Scrollable Area */}
        <div className="flex-1 overflow-y-auto p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {activeTab === 'Dashboard' && (
                <div className="space-y-8">
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    <Card title="Total Inventory" subtitle="Active containers in yard">
                      <p className="text-4xl font-light font-mono">{containers.length}</p>
                      <div className="mt-4 flex items-center gap-2 text-emerald-600 text-xs font-bold">
                        <Plus size={14} /> 12% from last week
                      </div>
                    </Card>
                    <Card title="Pending Verification" subtitle="Awaiting officer approval">
                      <p className="text-4xl font-light font-mono">
                        {containers.filter(c => c.verification_status === 'Pending').length}
                      </p>
                    </Card>
                    <Card title="Unpaid Invoices" subtitle="Pending finance clearance">
                      <p className="text-4xl font-light font-mono">
                        {containers.filter(c => c.billing_status === 'Unpaid').length}
                      </p>
                    </Card>
                    <Card title="Ready for Delivery" subtitle="Cleared for gate out">
                      <p className="text-4xl font-light font-mono">
                        {containers.filter(c => c.billing_status === 'Paid' && c.verification_status === 'Approved').length}
                      </p>
                    </Card>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    <div className="lg:col-span-2">
                      <Card title="System Alerts" subtitle="Action required items">
                        <div className="space-y-4">
                          {containers.filter(c => c.status === 'Held by Customs').map(c => (
                            <div key={c.id} className="flex items-center gap-4 p-4 bg-rose-50 border border-rose-100 rounded-lg">
                              <AlertCircle className="text-rose-500" size={20} />
                              <div className="flex-1">
                                <p className="text-xs font-bold text-rose-900">Customs Hold: {c.container_number}</p>
                                <p className="text-[10px] text-rose-600 uppercase tracking-wider">{c.verification_remarks}</p>
                              </div>
                              <Badge status="Held" />
                            </div>
                          ))}
                          {containers.filter(c => c.status === 'Pending ICD Review').map(c => (
                            <div key={c.id} className="flex items-center gap-4 p-4 bg-amber-50 border border-amber-100 rounded-lg">
                              <Bell className="text-amber-500" size={20} />
                              <div className="flex-1">
                                <p className="text-xs font-bold text-amber-900">New Nomination: {c.container_number}</p>
                                <p className="text-[10px] text-amber-600 uppercase tracking-wider">Awaiting ICD Admin Review</p>
                              </div>
                              <Badge status="Pending" />
                            </div>
                          ))}
                          {containers.filter(c => c.status === 'At Port' && c.billing_status === 'Unpaid').map(c => (
                            <div key={c.id} className="flex items-center gap-4 p-4 bg-blue-50 border border-blue-100 rounded-lg">
                              <Receipt className="text-blue-500" size={20} />
                              <div className="flex-1">
                                <p className="text-xs font-bold text-blue-900">Port Charges Due: {c.container_number}</p>
                                <p className="text-[10px] text-blue-600 uppercase tracking-wider">Container discharged but unpaid</p>
                              </div>
                              <Badge status="Unpaid" />
                            </div>
                          ))}
                          {containers.length === 0 && (
                            <p className="text-center py-8 text-zinc-400 text-xs italic">No active alerts</p>
                          )}
                        </div>
                      </Card>
                    </div>
                    <Card title="Recent Activity" subtitle="Real-time audit trail">
                      <div className="space-y-4">
                        {logs.slice(0, 5).map(log => (
                          <div key={log.id} className="flex gap-4 pb-4 border-b border-zinc-100 last:border-0">
                            <div className="w-10 h-10 rounded bg-zinc-100 flex items-center justify-center shrink-0">
                              <History size={16} className="text-zinc-500" />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-zinc-900">{log.action}: {log.details}</p>
                              <p className="text-[10px] text-zinc-500 mt-1 uppercase tracking-wider">
                                {log.full_name} ({log.role}) • {new Date(log.timestamp).toLocaleString()}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </Card>
                    <Card title="System Status" subtitle="Operational health">
                      <div className="space-y-6">
                        <div className="flex justify-between items-center">
                          <span className="text-xs font-bold uppercase tracking-widest text-zinc-500">Database Connection</span>
                          <span className="flex items-center gap-2 text-emerald-600 text-[10px] font-bold uppercase">
                            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" /> Online
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-xs font-bold uppercase tracking-widest text-zinc-500">Gate Operations</span>
                          <span className="flex items-center gap-2 text-emerald-600 text-[10px] font-bold uppercase">
                            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" /> Active
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-xs font-bold uppercase tracking-widest text-zinc-500">Customs Sync</span>
                          <span className="flex items-center gap-2 text-amber-600 text-[10px] font-bold uppercase">
                            <div className="w-2 h-2 rounded-full bg-amber-500" /> Delayed
                          </span>
                        </div>
                      </div>
                    </Card>
                  </div>
                </div>
              )}

              {activeTab === 'Nomination' && (
                <div className="max-w-2xl mx-auto">
                  <Card title="Container Nomination" subtitle="Client Submission for ICD Transfer">
                    <form onSubmit={handleGateIn} className="space-y-6">
                      <div className="grid grid-cols-2 gap-6">
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-zinc-500 tracking-widest mb-2">Nomination Type</label>
                          <select
                            className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-lg text-sm"
                            value={gateInForm.nomination_type}
                            onChange={e => setGateInForm({ ...gateInForm, nomination_type: e.target.value })}
                          >
                            <option>Standard</option>
                            <option>Private</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-zinc-500 tracking-widest mb-2">Container Number</label>
                          <input
                            type="text"
                            required
                            className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-lg font-mono text-sm uppercase"
                            value={gateInForm.container_number}
                            onChange={e => setGateInForm({ ...gateInForm, container_number: e.target.value })}
                            placeholder="MSCU1234567"
                          />
                        </div>
                      </div>
                      {gateInForm.nomination_type === 'Private' && (
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-zinc-500 tracking-widest mb-2">Nomination Letter (URL/Reference)</label>
                          <input
                            type="text"
                            required
                            className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-lg text-sm"
                            value={gateInForm.nomination_letter_url}
                            onChange={e => setGateInForm({ ...gateInForm, nomination_letter_url: e.target.value })}
                            placeholder="https://docs.google.com/..."
                          />
                          <p className="text-[10px] text-zinc-400 mt-1 italic">Required for private nominations</p>
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-6">
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-zinc-500 tracking-widest mb-2">Cargo Type</label>
                          <select
                            className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-lg text-sm"
                            value={gateInForm.cargo_type}
                            onChange={e => setGateInForm({ ...gateInForm, cargo_type: e.target.value })}
                          >
                            <option>FCL</option>
                            <option>LCL</option>
                            <option>Empty</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-zinc-500 tracking-widest mb-2">Size</label>
                          <select
                            className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-lg text-sm"
                            value={gateInForm.size}
                            onChange={e => setGateInForm({ ...gateInForm, size: e.target.value })}
                          >
                            <option>20</option>
                            <option>40</option>
                            <option>45</option>
                          </select>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-6">
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-zinc-500 tracking-widest mb-2">Type</label>
                          <select
                            className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-lg text-sm"
                            value={gateInForm.type}
                            onChange={e => setGateInForm({ ...gateInForm, type: e.target.value })}
                          >
                            <option>GP</option>
                            <option>HC</option>
                            <option>RF</option>
                            <option>OT</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-zinc-500 tracking-widest mb-2">BL Number</label>
                          <input
                            type="text"
                            required
                            className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-lg font-mono text-sm uppercase"
                            value={gateInForm.bl_number}
                            onChange={e => setGateInForm({ ...gateInForm, bl_number: e.target.value })}
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-6">
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-zinc-500 tracking-widest mb-2">Vessel Name</label>
                          <input
                            type="text"
                            required
                            className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-lg text-sm"
                            value={gateInForm.vessel_name}
                            onChange={e => setGateInForm({ ...gateInForm, vessel_name: e.target.value })}
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-zinc-500 tracking-widest mb-2">Voyage</label>
                          <input
                            type="text"
                            required
                            className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-lg text-sm"
                            value={gateInForm.voyage}
                            onChange={e => setGateInForm({ ...gateInForm, voyage: e.target.value })}
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        className="w-full bg-zinc-900 text-white py-4 rounded-lg font-bold uppercase tracking-widest hover:bg-zinc-800 transition-colors"
                      >
                        Submit Nomination
                      </button>
                    </form>
                  </Card>
                </div>
              )}

              {(activeTab === 'Containers' || activeTab === 'Yard' || activeTab === 'Port Ops' || activeTab === 'TANCIS' || activeTab === 'Customs' || activeTab === 'Billing' || activeTab === 'Interchange' || activeTab === 'Shipping' || activeTab === 'Transport' || activeTab === 'Delivery') && (
                <div className="space-y-8">
                  <Card 
                    title={`${activeTab} Management`} 
                    subtitle={`Listing all containers relevant to ${user.role}`}
                  >
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                    <div className="flex flex-wrap gap-2">
                      {['All', 'Pending Verification', 'Unpaid', 'Ready for Delivery'].map(f => (
                        <button
                          key={f}
                          onClick={() => setContainerFilter(f)}
                          className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest border transition-all ${
                            containerFilter === f 
                              ? 'bg-zinc-900 text-white border-zinc-900' 
                              : 'bg-white text-zinc-500 border-zinc-200 hover:border-zinc-400'
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={() => exportToCSV(filteredContainers, 'containers_export')}
                      className="flex items-center gap-2 px-4 py-2 bg-zinc-100 text-zinc-700 rounded-lg text-xs font-bold uppercase tracking-widest hover:bg-zinc-200 transition-colors"
                    >
                      <Download size={14} />
                      Export CSV
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-zinc-200">
                          <th className="py-4 px-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400">Container #</th>
                          <th className="py-4 px-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400">Details</th>
                          <th className="py-4 px-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400">Yard Location</th>
                          <th className="py-4 px-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400">Status</th>
                          <th className="py-4 px-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400">Verification</th>
                          <th className="py-4 px-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400">Billing</th>
                          <th className="py-4 px-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {filteredContainers.map(container => (
                          <tr key={container.id} className="hover:bg-zinc-50 transition-colors group">
                            <td className="py-4 px-2">
                              <p className="text-sm font-bold font-mono text-zinc-900">{container.container_number}</p>
                              <p className="text-[10px] text-zinc-500 uppercase tracking-tighter mt-0.5">ID: {container.id}</p>
                            </td>
                            <td className="py-4 px-2">
                              <p className="text-xs text-zinc-700">{container.size}' {container.type} / {container.cargo_type}</p>
                              <p className="text-[10px] text-zinc-400 italic mt-0.5">{container.vessel_name} ({container.voyage})</p>
                            </td>
                            <td className="py-4 px-2">
                              <p className="text-xs font-mono font-bold text-zinc-600">{container.yard_location || 'UNASSIGNED'}</p>
                            </td>
                            <td className="py-4 px-2">
                              <Badge status={container.status} />
                            </td>
                            <td className="py-4 px-2">
                              <Badge status={container.verification_status} />
                            </td>
                            <td className="py-4 px-2">
                              <Badge status={container.billing_status} />
                            </td>
                            <td className="py-4 px-2 text-right">
                              <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                {user.role === 'ROLE_BROAD_ICD_ADMIN' && container.status === 'Pending ICD Review' && (
                                  <>
                                    <button onClick={() => handleAction('/api/containers/review-nomination', { id: container.id, status: 'Approved' })} className="p-1.5 bg-emerald-100 text-emerald-700 rounded hover:bg-emerald-200" title="Approve Nomination"><CheckCircle size={16} /></button>
                                    <button onClick={() => handleAction('/api/containers/review-nomination', { id: container.id, status: 'Rejected' })} className="p-1.5 bg-rose-100 text-rose-700 rounded hover:bg-rose-200" title="Reject Nomination"><AlertCircle size={16} /></button>
                                  </>
                                )}
                                {user.role === 'ROLE_SHIPPING_LINE' && container.status === 'Awaiting Shipping Line Approval' && (
                                  <button onClick={() => handleAction('/api/containers/shipping-approve', { id: container.id })} className="p-1.5 bg-zinc-900 text-white rounded hover:bg-zinc-800" title="Approve & Upload Manifest"><FileText size={16} /></button>
                                )}
                                {user.role === 'ROLE_PORT_AUTHORITY' && container.status === 'Manifest Submitted' && (
                                  <button onClick={() => handleAction('/api/containers/port-discharge', { id: container.id })} className="p-1.5 bg-zinc-900 text-white rounded hover:bg-zinc-800" title="Log Discharge"><Truck size={16} /></button>
                                )}
                                {user.role === 'ROLE_FINANCE' && container.status === 'At Port' && (
                                  <button onClick={() => handleAction('/api/containers/port-pay', { id: container.id })} className="p-1.5 bg-emerald-600 text-white rounded hover:bg-emerald-700" title="Confirm Port Payment"><Receipt size={16} /></button>
                                )}
                                {user.role === 'ROLE_BROAD_ICD_OPERATIONS' && container.status === 'Ready for Transfer' && (
                                  <button onClick={() => {
                                    const truck = prompt('Enter Truck Number:');
                                    if(truck) handleAction('/api/containers/tancis-declare', { id: container.id, truck_number: truck });
                                  }} className="p-1.5 bg-zinc-900 text-white rounded hover:bg-zinc-800" title="Declare in TANCIS"><FileText size={16} /></button>
                                )}
                                {user.role === 'ROLE_TRA_CUSTOMS' && container.status === 'Declared in TANCIS' && (
                                  <>
                                    <button onClick={() => handleAction('/api/containers/customs-verify', { id: container.id, status: 'Approved', remarks: 'Passed' })} className="p-1.5 bg-emerald-100 text-emerald-700 rounded hover:bg-emerald-200" title="Customs Release"><CheckCircle size={16} /></button>
                                    <button onClick={() => handleAction('/api/containers/customs-verify', { id: container.id, status: 'Held', remarks: 'Inspection Required' })} className="p-1.5 bg-rose-100 text-rose-700 rounded hover:bg-rose-200" title="Hold Container"><AlertCircle size={16} /></button>
                                  </>
                                )}
                                {user.role === 'ROLE_BROAD_ICD_OPERATIONS' && container.status === 'Customs Cleared' && (
                                  <button onClick={() => {
                                    const seal = prompt('Enter Seal Number:');
                                    if(seal) handleAction('/api/containers/gate-in', { id: container.id, seal_number: seal, condition: 'Good' });
                                  }} className="p-1.5 bg-zinc-900 text-white rounded hover:bg-zinc-800" title="Gate In at ICD"><Truck size={16} /></button>
                                )}
                                {user.role === 'ROLE_FINANCE' && container.status === 'At ICD Yard' && (
                                  <button onClick={() => handleAction('/api/containers/generate-permit', { id: container.id })} className="p-1.5 bg-zinc-900 text-white rounded hover:bg-zinc-800" title="Generate Loading Permit"><Receipt size={16} /></button>
                                )}
                                {user.role === 'ROLE_INTERCHANGE' && container.status === 'Ready for Delivery' && (
                                  <button onClick={() => handleAction('/api/containers/interchange-release', { id: container.id })} className="p-1.5 bg-zinc-900 text-white rounded hover:bg-zinc-800" title="Release Container"><ShieldCheck size={16} /></button>
                                )}
                                {user.role === 'ROLE_INTERCHANGE' && container.status === 'Out for Delivery' && (
                                  <button onClick={() => handleAction('/api/containers/delivery-complete', { id: container.id })} className="p-1.5 bg-emerald-600 text-white rounded hover:bg-emerald-700" title="Confirm Delivery"><CheckCircle size={16} /></button>
                                )}
                                {activeTab === 'Yard' && (
                                  <button 
                                    onClick={() => handleYardMove(container.id)}
                                    className="p-1.5 bg-zinc-900 text-white rounded hover:bg-zinc-800 transition-colors flex items-center gap-2 px-3"
                                    title="Assign/Move Location"
                                  >
                                    <Grid size={16} />
                                    <span className="text-[10px] font-bold uppercase tracking-widest">Move</span>
                                  </button>
                                )}
                                <button 
                                  onClick={() => {
                                    setSelectedContainerForNotes(container);
                                    setNotesText(container.notes || '');
                                  }}
                                  className="p-1.5 bg-zinc-100 text-zinc-500 rounded hover:bg-zinc-200 transition-colors"
                                  title="View/Edit Notes"
                                >
                                  <StickyNote size={16} />
                                </button>
                                {container.nomination_letter_url && (
                                  <a 
                                    href={container.nomination_letter_url} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="p-1.5 bg-blue-50 text-blue-600 rounded hover:bg-blue-100 transition-colors"
                                    title="View Nomination Letter"
                                  >
                                    <FileText size={16} />
                                  </a>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>

                {activeTab === 'Transfers' && (
                  <Card title="Transfer Tracking" subtitle="Monitor status of all movement requests">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-zinc-200">
                            <th className="py-4 px-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400">Container #</th>
                            <th className="py-4 px-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400">Type</th>
                            <th className="py-4 px-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400">Status</th>
                            <th className="py-4 px-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400">Requested At</th>
                            <th className="py-4 px-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                          {transfers.map(t => (
                            <tr key={t.id} className="hover:bg-zinc-50 transition-colors">
                              <td className="py-4 px-2 font-mono text-sm font-bold">{t.container_number}</td>
                              <td className="py-4 px-2 text-xs">{t.request_type}</td>
                              <td className="py-4 px-2"><Badge status={t.status} /></td>
                              <td className="py-4 px-2 text-[10px] text-zinc-500">{new Date(t.requested_at).toLocaleString()}</td>
                              <td className="py-4 px-2 text-right">
                                {t.status === 'Pending' && (
                                  <div className="flex justify-end gap-2">
                                    <button 
                                      onClick={() => handleTransferUpdate(t.id, 'Approved')}
                                      className="p-1 px-2 bg-emerald-100 text-emerald-700 rounded text-[10px] font-bold uppercase"
                                    >
                                      Approve
                                    </button>
                                    <button 
                                      onClick={() => handleTransferUpdate(t.id, 'Rejected')}
                                      className="p-1 px-2 bg-rose-100 text-rose-700 rounded text-[10px] font-bold uppercase"
                                    >
                                      Reject
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                )}
              </div>
            )}

              {activeTab === 'Reporting' && (
                <div className="space-y-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <Card title="Inventory Distribution" subtitle="Containers by current status">
                      <div className="h-[300px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={reportData.inventory}
                              dataKey="count"
                              nameKey="status"
                              cx="50%"
                              cy="50%"
                              outerRadius={80}
                              label
                            >
                              {reportData.inventory.map((entry: any, index: number) => (
                                <Cell key={`cell-${index}`} fill={['#18181b', '#3f3f46', '#71717a', '#a1a1aa', '#d4d4d8'][index % 5]} />
                              ))}
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                    </Card>
                    <Card title="Revenue Summary" subtitle="Total collected charges">
                      <div className="h-[300px] flex flex-col justify-center items-center space-y-8">
                        <div className="text-center">
                          <p className="text-[10px] font-bold uppercase text-zinc-400 tracking-widest mb-1">Port Revenue</p>
                          <p className="text-5xl font-light font-mono text-zinc-900">${reportData.revenue.port.toLocaleString()}</p>
                        </div>
                        <div className="text-center">
                          <p className="text-[10px] font-bold uppercase text-zinc-400 tracking-widest mb-1">ICD Revenue</p>
                          <p className="text-5xl font-light font-mono text-zinc-900">${reportData.revenue.icd.toLocaleString()}</p>
                        </div>
                      </div>
                    </Card>
                  </div>
                  <Card title="Gate Operations Trend" subtitle="Daily Gate-In vs Gate-Out volume">
                    <div className="h-[400px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={reportData.gate.gateIn.map((gi: any) => ({
                          date: gi.date,
                          gateIn: gi.count,
                          gateOut: reportData.gate.gateOut.find((go: any) => go.date === gi.date)?.count || 0
                        }))}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f4f4f5" />
                          <XAxis dataKey="date" fontSize={10} tickLine={false} axisLine={false} />
                          <YAxis fontSize={10} tickLine={false} axisLine={false} />
                          <Tooltip 
                            contentStyle={{ backgroundColor: '#18181b', border: 'none', borderRadius: '8px', color: '#fff' }}
                            itemStyle={{ fontSize: '10px', textTransform: 'uppercase', fontWeight: 'bold' }}
                          />
                          <Bar dataKey="gateIn" fill="#18181b" radius={[4, 4, 0, 0]} name="Gate In" />
                          <Bar dataKey="gateOut" fill="#a1a1aa" radius={[4, 4, 0, 0]} name="Gate Out" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>
                </div>
              )}

              {activeTab === 'Modules' && (
                <div className="space-y-8">
                  <Card title="System Modules" subtitle="Overview of all integrated workflow modules">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {systemModules.map(mod => (
                        <div key={mod.id} className="p-6 bg-white border border-zinc-200 rounded-xl hover:shadow-md transition-all group">
                          <div className="flex justify-between items-start mb-4">
                            <div className="p-2 bg-zinc-900 text-white rounded-lg">
                              <Grid size={20} />
                            </div>
                            <span className="px-2 py-1 bg-emerald-50 text-emerald-700 text-[10px] font-bold uppercase rounded border border-emerald-100">
                              {mod.status}
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-zinc-900 mb-1">{mod.name}</h4>
                          <p className="text-[10px] text-zinc-500 font-mono uppercase tracking-tighter">{mod.id}</p>
                          <div className="mt-4 pt-4 border-t border-zinc-100 flex items-center justify-between">
                            <span className="text-[10px] text-zinc-400 uppercase font-bold tracking-widest">Core Workflow</span>
                            <ChevronRight size={14} className="text-zinc-300 group-hover:text-zinc-900 transition-colors" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>
              )}

              {activeTab === 'Users' && (
                <div className="space-y-8">
                  <Card title="User Management" subtitle="Manage system access and roles">
                    <div className="flex justify-end mb-6">
                      <button 
                        onClick={() => {
                          const username = prompt('Enter Username:');
                          const fullName = prompt('Enter Full Name:');
                          const role = prompt('Enter Role (e.g. ROLE_CLIENT):');
                          const password = prompt('Enter Password:');
                          if(username && fullName && role && password) {
                            handleAction('/api/users', { username, full_name: fullName, role, password, admin_id: user.id });
                            fetchUsers();
                          }
                        }}
                        className="flex items-center gap-2 px-4 py-2 bg-zinc-900 text-white rounded-lg text-xs font-bold uppercase tracking-widest hover:bg-zinc-800 transition-colors"
                      >
                        <Plus size={14} />
                        Add New User
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-zinc-200">
                            <th className="py-4 px-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400">Full Name</th>
                            <th className="py-4 px-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400">Username</th>
                            <th className="py-4 px-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400">Role</th>
                            <th className="py-4 px-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                          {usersList.map(u => (
                            <tr key={u.id} className="hover:bg-zinc-50 transition-colors">
                              <td className="py-4 px-2 text-sm font-bold text-zinc-900">{u.full_name}</td>
                              <td className="py-4 px-2 text-xs font-mono text-zinc-500">{u.username}</td>
                              <td className="py-4 px-2">
                                <span className="px-2 py-1 bg-zinc-100 text-zinc-600 text-[10px] font-bold uppercase rounded border border-zinc-200">
                                  {u.role}
                                </span>
                              </td>
                              <td className="py-4 px-2 text-right">
                                <button className="text-xs font-bold text-zinc-400 hover:text-zinc-900 uppercase tracking-widest">Edit</button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                </div>
              )}

              {activeTab === 'Audit Logs' && (
                <Card title="System Audit Trail" subtitle="Full historical record of all actions">
                  <div className="flex justify-end mb-4">
                    <button
                      onClick={() => exportToCSV(logs, 'audit_logs_export')}
                      className="flex items-center gap-2 px-4 py-2 bg-zinc-100 text-zinc-700 rounded-lg text-xs font-bold uppercase tracking-widest hover:bg-zinc-200 transition-colors"
                    >
                      <Download size={14} />
                      Export CSV
                    </button>
                  </div>
                  <div className="space-y-4">
                    {logs.map(log => (
                      <div key={log.id} className="flex items-start gap-4 p-4 bg-zinc-50 rounded-lg border border-zinc-100">
                        <div className="w-10 h-10 rounded-full bg-white border border-zinc-200 flex items-center justify-center shrink-0">
                          <User size={16} className="text-zinc-400" />
                        </div>
                        <div className="flex-1">
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="text-xs font-bold text-zinc-900">
                                <span className="text-zinc-400 uppercase tracking-widest mr-2">{log.action}</span>
                                {log.details}
                              </p>
                              <p className="text-[10px] text-zinc-500 mt-1 uppercase tracking-wider">
                                {log.full_name} • {log.role}
                              </p>
                            </div>
                            <span className="text-[10px] font-mono text-zinc-400">
                              {new Date(log.timestamp).toLocaleString()}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Notes Modal */}
      <AnimatePresence>
        {selectedContainerForNotes && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden"
            >
              <div className="p-6 bg-zinc-900 text-white flex justify-between items-center">
                <div>
                  <h3 className="text-lg font-bold uppercase tracking-widest">Container Notes</h3>
                  <p className="text-xs text-zinc-400 font-mono mt-1">{selectedContainerForNotes.container_number}</p>
                </div>
                <button onClick={() => setSelectedContainerForNotes(null)} className="text-zinc-400 hover:text-white">
                  <X size={24} />
                </button>
              </div>
              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-zinc-500 tracking-widest mb-2">Notes & Observations</label>
                  <textarea
                    className="w-full h-40 px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-zinc-900 outline-none transition-all text-sm resize-none"
                    placeholder="Enter any specific notes about this container..."
                    value={notesText}
                    onChange={(e) => setNotesText(e.target.value)}
                  />
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => setSelectedContainerForNotes(null)}
                    className="flex-1 px-4 py-3 bg-zinc-100 text-zinc-600 rounded-lg font-bold uppercase tracking-widest text-xs hover:bg-zinc-200 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleNotesUpdate}
                    className="flex-1 px-4 py-3 bg-zinc-900 text-white rounded-lg font-bold uppercase tracking-widest text-xs hover:bg-zinc-800 transition-colors"
                  >
                    Save Notes
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
