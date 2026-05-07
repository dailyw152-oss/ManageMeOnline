/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { auth, db } from './lib/firebase';
import { onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut, User } from 'firebase/auth';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { 
  LayoutDashboard, 
  Stethoscope, 
  ReceiptIndianRupee, 
  Settings as SettingsIcon, 
  LogOut, 
  Moon, 
  Sun,
  Search,
  Bell,
  User as UserIcon,
  Menu,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Toaster, toast } from 'sonner';
import { View, Setting } from './types';
import Dashboard from './components/Dashboard';
import OperationList from './components/OperationList';
import ExpenseManager from './components/ExpenseManager';
import Settings from './components/Settings';

const DEFAULT_SETTINGS: Setting = {
  basicPackageName: 'Basic Package',
  basicPackagePrice: 5000,
  standardPackageName: 'Standard Package',
  standardPackagePrice: 15000,
  premiumPackageName: 'Premium Package',
  premiumPackagePrice: 35000,
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeView, setActiveView] = useState<View>('dashboard');
  const [settings, setSettings] = useState<Setting>(DEFAULT_SETTINGS);
  const [darkMode, setDarkMode] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;
    const unsub = onSnapshot(doc(db, 'settings', 'global'), (snap) => {
      if (snap.exists()) {
        setSettings(snap.data() as Setting);
      } else {
        setDoc(doc(db, 'settings', 'global'), DEFAULT_SETTINGS);
      }
    });
    return () => unsub();
  }, [user]);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  const handleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      toast.success('Logged in successfully');
    } catch (error) {
      console.error(error);
      toast.error('Login failed');
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    toast.info('Logged out');
  };

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
          className="w-12 h-12 border-4 border-cyan-500 border-t-transparent rounded-full"
        />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 relative overflow-hidden">
        <div className="absolute inset-0 z-0">
          <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-cyan-500/10 blur-[120px]" />
          <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-blue-500/10 blur-[120px]" />
        </div>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative z-10 w-full max-w-md p-8 rounded-3xl shadow-2xl border border-white/20 dark:border-white/5 bg-white/40 dark:bg-slate-900/40 backdrop-blur-xl"
        >
          <div className="text-center mb-8">
            <div className="w-20 h-20 bg-gradient-to-br from-cyan-400 to-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-cyan-500/20 transform -rotate-6">
              <Stethoscope className="w-10 h-10 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">Dr. Hasan Ali ENT</h1>
            <p className="text-slate-600 dark:text-slate-400">Premium Management System</p>
          </div>

          <button
            onClick={handleLogin}
            className="w-full py-4 px-6 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl font-semibold flex items-center justify-center gap-3 hover:scale-[1.02] active:scale-[0.98] transition-all shadow-xl shadow-slate-900/10 dark:shadow-white/5"
          >
            <img src="https://www.google.com/favicon.ico" alt="Google" className="w-5 h-5" />
            Sign in with Google
          </button>
          
          <p className="text-xs text-center mt-6 text-slate-500 dark:text-slate-500 leading-relaxed">
            Secure admin access restricted to authorized personnel only.
          </p>
        </motion.div>
        <Toaster richColors position="top-right" />
      </div>
    );
  }

  const NavItem = ({ icon: Icon, label, id }: { icon: any, label: string, id: View }) => (
    <button
      onClick={() => setActiveView(id)}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300 ${
        activeView === id 
        ? 'bg-white/10 text-cyan-400 border border-white/10 shadow-inner' 
        : 'text-slate-400 hover:bg-white/5'
      }`}
    >
      <Icon className={`w-5 h-5 ${activeView === id ? 'scale-110' : ''} transition-transform`} />
      <span className="font-medium">{label}</span>
      {activeView === id && (
        <motion.div 
          layoutId="active-pill"
          className="ml-auto w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]"
        />
      )}
    </button>
  );

  return (
    <div className="min-h-screen bg-blue-50/30 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex overflow-hidden font-sans">
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.aside
            initial={{ x: -300 }}
            animate={{ x: 0 }}
            exit={{ x: -300 }}
            className="w-72 sidebar-gradient text-white flex flex-col z-50 overflow-y-auto shadow-2xl"
          >
            <div className="p-6 flex items-center gap-3">
              <div className="w-10 h-10 bg-cyan-400 rounded-xl flex items-center justify-center shadow-lg shadow-cyan-500/50">
                <Stethoscope className="w-6 h-6 text-slate-900" />
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-lg leading-tight tracking-tight">Dr. Hasan Ali</span>
                <span className="text-[10px] uppercase tracking-widest text-cyan-400 font-bold">ENT Specialist</span>
              </div>
            </div>

            <nav className="flex-1 px-4 space-y-2 mt-4">
              <NavItem icon={LayoutDashboard} label="Dashboard" id="dashboard" />
              <NavItem icon={Stethoscope} label="Operations" id="operations" />
              <NavItem icon={ReceiptIndianRupee} label="Expenses" id="expenses" />
              <NavItem icon={SettingsIcon} label="Settings" id="settings" />
            </nav>

            <div className="p-4 mt-auto">
              <div className="p-4 bg-slate-800/50 rounded-2xl border border-white/5 mb-4">
                <p className="text-[10px] text-slate-400 uppercase font-bold tracking-widest mb-2">System Status</p>
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  Professional Edition
                </div>
              </div>
              
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-4 py-3 text-slate-400 hover:text-white hover:bg-white/5 rounded-xl transition-all font-medium"
              >
                <LogOut className="w-5 h-5" />
                Logout
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      <main className="flex-1 h-screen overflow-y-auto relative bg-blue-50/30 dark:bg-slate-950/50">
        <header className="sticky top-0 z-40 bg-white/70 dark:bg-slate-950/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg lg:hidden"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h2 className="text-xl font-black text-slate-900 dark:text-white tracking-tight capitalize">{activeView}</h2>
          </div>

          <div className="flex items-center gap-6">
            <div className="hidden md:flex items-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-900 rounded-full border border-slate-200 dark:border-slate-800 shadow-inner">
              <Search className="w-4 h-4 text-slate-400" />
              <input 
                type="text" 
                placeholder="Search patient or logs..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-transparent border-none focus:ring-0 text-sm w-48 outline-none text-slate-900 dark:text-white"
              />
            </div>
            
            <div className="flex items-center gap-3">
              <button
                onClick={() => setDarkMode(!darkMode)}
                className="p-2 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>

              <button className="relative p-2 text-slate-500 hover:text-slate-900 transition-colors">
                <Bell className="w-5 h-5" />
                <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full ring-2 ring-white dark:ring-slate-950" />
              </button>

              <div className="flex items-center gap-3 pl-6 border-l border-slate-200 dark:border-slate-800">
                <div className="hidden sm:block text-right">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">{user.displayName}</p>
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-tighter">Administrator</p>
                </div>
                <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-cyan-400 to-blue-600 p-[2px] shadow-lg">
                  <div className="w-full h-full rounded-full bg-white dark:bg-slate-900 flex items-center justify-center font-bold text-blue-600 dark:text-cyan-400 text-sm">
                    {user.displayName?.split(' ').map(n => n[0]).join('').toUpperCase() || 'AD'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </header>

        <div className="p-8 max-w-[1600px] mx-auto min-h-[calc(100vh-72px)] bg-blue-50/10">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeView}
              initial={{ opacity: 0, scale: 0.98, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: -10 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
            >
              {activeView === 'dashboard' && <Dashboard settings={settings} globalSearch={searchQuery} />}
              {activeView === 'operations' && <OperationList settings={settings} globalSearch={searchQuery} />}
              {activeView === 'expenses' && <ExpenseManager globalSearch={searchQuery} />}
              {activeView === 'settings' && <Settings settings={settings} onSave={setSettings} />}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      <Toaster richColors position="top-right" theme={darkMode ? 'dark' : 'light'} />
    </div>
  );
}

