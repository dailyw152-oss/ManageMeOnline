import React, { useMemo, useState, useEffect } from 'react';
import { db, auth } from '../lib/firebase';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { Operation, Expense, Setting } from '../types';
import { 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  Activity, 
  Users, 
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  Wallet
} from 'lucide-react';
import { motion } from 'motion/react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell
} from 'recharts';
import { format, subDays, startOfMonth, endOfMonth, isWithinInterval } from 'date-fns';

interface DashboardProps {
  settings: Setting;
  globalSearch?: string;
}

export default function Dashboard({ settings, globalSearch = '' }: DashboardProps) {
  const [operations, setOperations] = useState<Operation[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!auth.currentUser) return;

    const qOps = query(collection(db, 'operations'), where('createdBy', '==', auth.currentUser.uid));
    const qExp = query(collection(db, 'expenses'), where('createdBy', '==', auth.currentUser.uid));

    const unsubOps = onSnapshot(qOps, (snap) => {
      setOperations(snap.docs.map(d => ({ id: d.id, ...d.data() } as Operation)));
    });

    const unsubExp = onSnapshot(qExp, (snap) => {
      setExpenses(snap.docs.map(d => ({ id: d.id, ...d.data() } as Expense)));
      setLoading(false);
    });

    return () => { unsubOps(); unsubExp(); };
  }, []);

  const stats = useMemo(() => {
    const totalIncome = operations.reduce((sum, op) => sum + op.packagePrice, 0);
    const totalExpenses = expenses.reduce((sum, exp) => sum + exp.amount, 0);
    const netProfit = totalIncome - totalExpenses;

    const now = new Date();
    const start = startOfMonth(now);
    const end = endOfMonth(now);

    const monthlyIncome = operations
      .filter(op => isWithinInterval(new Date(op.operationDate), { start, end }))
      .reduce((sum, op) => sum + op.packagePrice, 0);

    const monthlyExpenses = expenses
      .filter(exp => isWithinInterval(new Date(exp.date), { start, end }))
      .reduce((sum, exp) => sum + exp.amount, 0);

    return { totalIncome, totalExpenses, netProfit, monthlyIncome, monthlyExpenses };
  }, [operations, expenses]);

  const chartData = useMemo(() => {
    // Last 7 days comparison
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = subDays(new Date(), 6 - i);
      const dateStr = format(d, 'yyyy-MM-dd');
      
      const income = operations
        .filter(op => op.operationDate.startsWith(dateStr))
        .reduce((sum, op) => sum + op.packagePrice, 0);
        
      const expense = expenses
        .filter(exp => exp.date === dateStr)
        .reduce((sum, exp) => sum + exp.amount, 0);

      return {
        name: format(d, 'EEE'),
        income,
        expense,
        profit: income - expense
      };
    });
    return days;
  }, [operations, expenses]);

  const recentActivity = useMemo(() => {
    const all = [
      ...operations.map(op => ({ ...op, type: 'operation', sortDate: new Date(op.createdAt) })),
      ...expenses.map(exp => ({ ...exp, type: 'expense', sortDate: new Date(exp.createdAt) }))
    ];
    
    const filtered = globalSearch 
      ? all.filter(item => {
          const searchLower = globalSearch.toLowerCase();
          if (item.type === 'operation') {
            return (item as any).patientName?.toLowerCase().includes(searchLower) || 
                   (item as any).operationType?.toLowerCase().includes(searchLower);
          } else {
            return (item as any).title?.toLowerCase().includes(searchLower) || 
                   (item as any).description?.toLowerCase().includes(searchLower);
          }
        })
      : all;

    return filtered.sort((a, b) => b.sortDate.getTime() - a.sortDate.getTime())
    .slice(0, 10);
  }, [operations, expenses, globalSearch]);

  const StatCard = ({ title, value, icon: Icon, trend, color, delay, featured }: any) => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className={`p-6 rounded-3xl relative overflow-hidden group transition-all duration-500 ${
        featured 
        ? 'bg-cyan-500 shadow-xl shadow-cyan-200/50 text-white' 
        : 'bg-white dark:bg-slate-900 shadow-sm border border-slate-100 dark:border-slate-800 hover:shadow-2xl hover:-translate-y-1'
      }`}
    >
      {!featured && <div className={`absolute top-0 right-0 w-32 h-32 bg-${color}-500/5 blur-3xl rounded-full -mr-16 -mt-16 group-hover:bg-${color}-500/10 transition-colors`} />}
      
      <div className="flex items-start justify-between relative z-10">
        <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
          featured 
          ? 'bg-white/20 backdrop-blur-md' 
          : `bg-${color}-500/10 border border-${color}-500/20`
        }`}>
          <Icon className={`w-8 h-8 ${featured ? 'text-white' : `text-${color}-600 dark:text-${color}-400`}`} />
        </div>
        {trend && (
          <div className={`flex items-center gap-1 text-xs font-black px-2 py-1 rounded-full ${
            featured 
            ? 'bg-white/20 text-white' 
            : trend > 0 ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'
          }`}>
            {trend > 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
            {Math.abs(trend)}%
          </div>
        )}
      </div>

      <div className="mt-8 relative z-10">
        <p className={`text-xs font-bold uppercase tracking-widest ${featured ? 'text-cyan-100' : 'text-slate-400'}`}>{title}</p>
        <h3 className={`text-3xl font-black mt-2 tracking-tight ${featured ? 'text-white' : 'text-slate-900 dark:text-white'}`}>৳{value.toLocaleString()}</h3>
        {featured && <button className="mt-6 bg-white/20 hover:bg-white/30 backdrop-blur-md px-4 py-2 rounded-xl text-xs font-black uppercase tracking-tighter border border-white/20 transition-all">Quick Report</button>}
      </div>
    </motion.div>
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      {/* Top Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        <StatCard title="Monthly Revenue" value={stats.totalIncome} icon={TrendingUp} color="blue" trend={12.5} delay={0.1} />
        <StatCard title="Total Expenses" value={stats.totalExpenses} icon={TrendingDown} color="rose" trend={4.2} delay={0.2} />
        <StatCard title="Net Profit" value={stats.netProfit} icon={Wallet} color="cyan" delay={0.3} />
        <StatCard title="Total Patients" value={operations.length} icon={Users} featured delay={0.4} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Chart */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.5 }}
          className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-sm border border-slate-100 dark:border-slate-800 p-8"
        >
          <div className="flex items-center justify-between mb-8">
            <div>
              <h4 className="text-xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                <span className="w-2 h-6 bg-blue-600 rounded-full"></span>
                Performance Analytics
              </h4>
              <p className="text-xs text-slate-500 font-bold uppercase tracking-widest mt-1">Weekly Analytics</p>
            </div>
            <div className="flex gap-4">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-cyan-500 shadow-[0_0_8px_rgba(6,182,212,0.6)]" />
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Income</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.6)]" />
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Expense</span>
              </div>
            </div>
          </div>

          <div className="h-[350px] w-full mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorIncome" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorExpense" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" opacity={0.3} />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fontWeight: 700, fill: '#94a3b8' }} 
                  dy={10}
                />
                <YAxis hide />
                <Tooltip 
                  contentStyle={{ 
                    borderRadius: '16px', 
                    border: '1px solid rgba(226, 232, 240, 0.8)', 
                    boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                    backgroundColor: 'rgba(255,255,255,0.95)',
                    backdropFilter: 'blur(8px)'
                  }}
                  itemStyle={{ fontSize: '12px', fontWeight: 'bold' }}
                />
                <Area type="monotone" dataKey="income" stroke="#06b6d4" strokeWidth={4} fillOpacity={1} fill="url(#colorIncome)" />
                <Area type="monotone" dataKey="expense" stroke="#ef4444" strokeWidth={4} fillOpacity={1} fill="url(#colorExpense)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Recent Activity */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.6 }}
          className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-sm border border-slate-100 dark:border-slate-800 p-8 flex flex-col"
        >
          <div className="flex items-center justify-between mb-8">
            <h4 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">Recent Ledger</h4>
            <button className="text-[10px] font-black text-blue-600 dark:text-cyan-400 uppercase tracking-widest hover:underline">View All</button>
          </div>

          <div className="space-y-6 flex-1 overflow-auto pr-2 custom-scrollbar">
            {recentActivity.map((item: any, idx) => (
              <div key={idx} className="flex gap-4 relative group">
                <div className={`w-12 h-12 rounded-2xl flex-shrink-0 flex items-center justify-center border shadow-sm transition-all duration-300 group-hover:scale-110 ${
                  item.type === 'operation' 
                  ? 'bg-cyan-500/10 border-cyan-500/20 text-cyan-600 shadow-cyan-100 dark:shadow-none' 
                  : 'bg-red-500/10 border-red-500/20 text-red-600 shadow-red-100 dark:shadow-none'
                }`}>
                  {item.type === 'operation' ? <Activity className="w-6 h-6" /> : <Wallet className="w-6 h-6" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-bold text-sm text-slate-900 dark:text-white truncate">
                        {item.type === 'operation' ? item.patientName : item.title}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5 font-bold uppercase tracking-tighter">
                        {format(item.sortDate, 'MMM dd, HH:mm')}
                      </p>
                    </div>
                    <p className={`text-sm font-black ${item.type === 'operation' ? 'text-emerald-500' : 'text-slate-900 dark:text-white'}`}>
                      {item.type === 'operation' ? '+' : '-'}৳{(item.packagePrice || item.amount).toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>
            ))}

            {recentActivity.length === 0 && (
              <div className="text-center py-12 text-slate-400">
                <Calendar className="w-12 h-12 mx-auto mb-4 opacity-20" />
                <p>No recent activity</p>
              </div>
            )}
          </div>
        </motion.div>
      </div>

      {/* Monthly Highlight */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7 }}
          className="p-8 rounded-[3rem] bg-slate-900 text-white relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-500/20 blur-[100px] rounded-full -mr-32 -mt-32" />
          <div className="relative z-10">
            <h4 className="text-2xl font-bold mb-2">Monthly Summary</h4>
            <p className="text-slate-400 text-sm mb-8">Performance for {format(new Date(), 'MMMM yyyy')}</p>
            
            <div className="grid grid-cols-2 gap-8">
              <div>
                <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Monthly Income</p>
                <p className="text-3xl font-black">৳{stats.monthlyIncome.toLocaleString()}</p>
              </div>
              <div>
                <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Monthly Cost</p>
                <p className="text-3xl font-black">৳{stats.monthlyExpenses.toLocaleString()}</p>
              </div>
            </div>

            <div className="mt-8 pt-8 border-t border-white/10 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Monthly Net</p>
              </div>
              <p className={`text-2xl font-black ${stats.monthlyIncome - stats.monthlyExpenses >= 0 ? 'text-cyan-400' : 'text-red-400'}`}>
                ৳{(stats.monthlyIncome - stats.monthlyExpenses).toLocaleString()}
              </p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
          className="glass-card p-8 rounded-[3rem] shadow-2xl relative overflow-hidden"
        >
          <h4 className="text-xl font-bold mb-6">Patient Distribution</h4>
          <div className="h-[180px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" opacity={0.5} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748B' }} />
                <Tooltip cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                <Bar dataKey="income" radius={[10, 10, 0, 0]}>
                  {chartData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={['#06b6d4', '#3b82f6', '#6366f1', '#8b5cf6'][index % 4]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-6 flex items-center justify-center gap-6">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-cyan-500" />
              <span className="text-xs font-bold text-slate-500">Growth</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-blue-500" />
              <span className="text-xs font-bold text-slate-500">Stability</span>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
