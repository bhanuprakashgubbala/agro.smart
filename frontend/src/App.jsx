import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard, MapPin, Cpu, Droplets, Video, Satellite, Sparkles,
  Plane, Users, ClipboardList, Wallet, Store, CreditCard, LifeBuoy,
  Stethoscope, Wrench, Shield, LogOut, Globe, Sprout, Menu, X,
} from 'lucide-react';
import { api, getToken, setToken } from './api';
import { tr } from './i18n';
import AgroBot from './components/AgroBot';
import LoginPage from './pages/LoginPage';
import FarmerDashboard from './pages/FarmerDashboard';
import LandRegistration from './pages/LandRegistration';
import IoTSensors from './pages/IoTSensors';
import SmartIrrigation from './pages/SmartIrrigation';
import SmartMonitoring from './pages/SmartMonitoring';
import SatelliteMonitoring from './pages/SatelliteMonitoring';
import AICropAdvisory from './pages/AICropAdvisory';
import DroneBooking from './pages/DroneBooking';
import WorkerMarketplace from './pages/WorkerMarketplace';
import BookingsHistory from './pages/BookingsHistory';
import ExpensesHarvest from './pages/ExpensesHarvest';
import CropMarketplace from './pages/CropMarketplace';
import Subscriptions from './pages/Subscriptions';
import ComplaintsSupport from './pages/ComplaintsSupport';
import { ExpertDashboard, DroneDashboard, WorkerDashboard, EquipmentDashboard } from './pages/RoleDashboards';
import AdminDashboard from './pages/AdminDashboard';

const ROLE_MENUS = {
  farmer: [
    { id: 'dashboard', icon: LayoutDashboard, key: 'dashboard' },
    { id: 'farms', icon: MapPin, key: 'farms' },
    { id: 'sensors', icon: Cpu, key: 'sensors' },
    { id: 'irrigation', icon: Droplets, key: 'irrigation' },
    { id: 'monitor', icon: Video, key: 'monitor' },
    { id: 'satellite', icon: Satellite, key: 'satellite' },
    { id: 'advisory', icon: Sparkles, key: 'advisory' },
    { id: 'droneBooking', icon: Plane, key: 'droneBooking' },
    { id: 'workers', icon: Users, key: 'workers' },
    { id: 'bookings', icon: ClipboardList, key: 'bookings' },
    { id: 'expenses', icon: Wallet, key: 'expenses' },
    { id: 'market', icon: Store, key: 'market' },
    { id: 'plans', icon: CreditCard, key: 'plans' },
    { id: 'complaints', icon: LifeBuoy, key: 'complaints' },
  ],
  worker: [
    { id: 'workerDash', icon: Users, key: 'workerDash' },
    { id: 'bookings', icon: ClipboardList, key: 'bookings' },
    { id: 'complaints', icon: LifeBuoy, key: 'complaints' },
  ],
  drone: [
    { id: 'droneDash', icon: Plane, key: 'droneDash' },
    { id: 'bookings', icon: ClipboardList, key: 'bookings' },
    { id: 'complaints', icon: LifeBuoy, key: 'complaints' },
  ],
  expert: [
    { id: 'expertDash', icon: Stethoscope, key: 'expertDash' },
    { id: 'advisory', icon: Sparkles, key: 'advisory' },
    { id: 'market', icon: Store, key: 'market' },
    { id: 'complaints', icon: LifeBuoy, key: 'complaints' },
  ],
  equipment: [
    { id: 'equipmentDash', icon: Wrench, key: 'equipmentDash' },
    { id: 'complaints', icon: LifeBuoy, key: 'complaints' },
  ],
  admin: [
    { id: 'adminDash', icon: Shield, key: 'adminDash' },
    { id: 'bookings', icon: ClipboardList, key: 'bookings' },
    { id: 'market', icon: Store, key: 'market' },
    { id: 'plans', icon: CreditCard, key: 'plans' },
    { id: 'complaints', icon: LifeBuoy, key: 'complaints' },
  ],
};

export default function App() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState('dashboard');
  const [lang, setLang] = useState(localStorage.getItem('agro_lang') || 'en');
  const [selectedFarmId, setSelectedFarmId] = useState(null);
  const [booting, setBooting] = useState(true);
  const [mobileNav, setMobileNav] = useState(false);

  const changeLang = (next) => {
    setLang(next);
    localStorage.setItem('agro_lang', next);
  };

  const refreshUser = async () => {
    const me = await api('/me');
    setUser(me);
    return me;
  };

  useEffect(() => {
    const handleUnauth = () => setUser(null);
    window.addEventListener('agro-unauthorized', handleUnauth);
    (async () => {
      if (getToken()) {
        try {
          const me = await refreshUser();
          setPage(ROLE_MENUS[me.role][0].id);
        } catch {
          setToken('');
        }
      }
      setBooting(false);
    })();
    return () => window.removeEventListener('agro-unauthorized', handleUnauth);
  }, []);

  const handleLogin = (u) => {
    setUser(u);
    setPage(ROLE_MENUS[u.role][0].id);
  };

  const logout = async () => {
    try {
      await api('/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setToken('');
    setUser(null);
  };

  if (booting) {
    return <div className="min-h-screen grid place-items-center text-sm text-slate-500">Loading AgroConnect...</div>;
  }

  if (!user) {
    return <LoginPage onLogin={handleLogin} lang={lang} setLang={changeLang} />;
  }

  const menu = ROLE_MENUS[user.role] || ROLE_MENUS.farmer;

  const renderPage = () => {
    switch (page) {
      case 'dashboard':
        return <FarmerDashboard user={user} lang={lang} onNavigate={setPage} selectedFarmId={selectedFarmId} setSelectedFarmId={setSelectedFarmId} />;
      case 'farms':
        return <LandRegistration />;
      case 'sensors':
        return <IoTSensors selectedFarmId={selectedFarmId} setSelectedFarmId={setSelectedFarmId} />;
      case 'irrigation':
        return <SmartIrrigation selectedFarmId={selectedFarmId} setSelectedFarmId={setSelectedFarmId} />;
      case 'monitor':
        return <SmartMonitoring selectedFarmId={selectedFarmId} setSelectedFarmId={setSelectedFarmId} />;
      case 'satellite':
        return <SatelliteMonitoring selectedFarmId={selectedFarmId} setSelectedFarmId={setSelectedFarmId} />;
      case 'advisory':
        return <AICropAdvisory selectedFarmId={selectedFarmId} />;
      case 'droneBooking':
        return <DroneBooking selectedFarmId={selectedFarmId} onBooked={() => {}} />;
      case 'workers':
        return <WorkerMarketplace selectedFarmId={selectedFarmId} />;
      case 'bookings':
        return <BookingsHistory user={user} />;
      case 'expenses':
        return <ExpensesHarvest selectedFarmId={selectedFarmId} setSelectedFarmId={setSelectedFarmId} />;
      case 'market':
        return <CropMarketplace user={user} />;
      case 'plans':
        return <Subscriptions user={user} refreshUser={refreshUser} />;
      case 'complaints':
        return <ComplaintsSupport user={user} />;
      case 'expertDash':
        return <ExpertDashboard user={user} />;
      case 'droneDash':
        return <DroneDashboard user={user} refreshUser={refreshUser} />;
      case 'workerDash':
        return <WorkerDashboard user={user} refreshUser={refreshUser} />;
      case 'equipmentDash':
        return <EquipmentDashboard user={user} />;
      case 'adminDash':
        return <AdminDashboard />;
      default:
        return <FarmerDashboard user={user} lang={lang} onNavigate={setPage} selectedFarmId={selectedFarmId} setSelectedFarmId={setSelectedFarmId} />;
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 flex-col bg-gradient-to-b from-agro-950 via-agro-900 to-agro-950 text-emerald-100 sticky top-0 h-screen shrink-0 border-r border-agro-800/60">
        <div className="p-5 flex items-center gap-3 border-b border-agro-800/70">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-emerald-500 to-agro-600 flex items-center justify-center text-white shadow-md">
            <Sprout className="h-5 w-5" />
          </div>
          <div>
            <p className="font-extrabold text-white tracking-tight text-sm">{tr(lang, 'brand')}</p>
            <p className="text-[10px] font-mono text-emerald-300 uppercase tracking-widest">{user.role} portal</p>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {menu.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setPage(item.id)}
                className={`w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-all text-left ${
                  active
                    ? 'bg-gradient-to-r from-emerald-500/25 to-agro-600/30 text-white border border-emerald-400/30 shadow-sm'
                    : 'text-emerald-100/75 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-emerald-300' : ''}`} />
                {tr(lang, item.key)}
              </button>
            );
          })}
        </nav>
        <div className="p-4 border-t border-agro-800/70 bg-black/20 flex items-center gap-3">
          <div className="h-9 w-9 rounded-full bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-xs font-extrabold text-emerald-200 shrink-0">
            {(user.name || 'U').slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="font-bold text-white text-xs truncate">{user.name}</p>
            <p className="text-emerald-300/80 font-mono text-[10px] truncate">{user.uid} {user.role === 'farmer' ? `· ${user.plan}` : ''}</p>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNav && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 bg-agro-900 text-white p-4 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <span className="font-extrabold">AGROCONNECT</span>
              <button onClick={() => setMobileNav(false)}><X className="h-5 w-5" /></button>
            </div>
            <div className="space-y-1 overflow-y-auto flex-1">
              {menu.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => { setPage(item.id); setMobileNav(false); }}
                    className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold ${
                      page === item.id ? 'bg-agro-600 text-white' : 'text-emerald-100 hover:bg-agro-800'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {tr(lang, item.key)}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex-1 bg-black/40" onClick={() => setMobileNav(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileNav(true)} className="lg:hidden rounded-lg p-1.5 border border-slate-200">
              <Menu className="h-5 w-5" />
            </button>
            <p className="text-xs sm:text-sm font-medium text-slate-600 hidden sm:block">
              {tr(lang, 'tagline')}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => changeLang(lang === 'en' ? 'te' : 'en')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Globe className="h-3.5 w-3.5 text-agro-600" />
              {lang === 'en' ? 'తెలుగు' : 'English'}
            </button>
            <button
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              {tr(lang, 'logout')}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {renderPage()}
        </main>
      </div>

      <AgroBot lang={lang} />
    </div>
  );
}
