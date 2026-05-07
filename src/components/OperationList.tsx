import React, { useState, useEffect, useMemo } from 'react';
import { db, auth, OperationType, handleFirestoreError } from '../lib/firebase';
import { collection, query, where, onSnapshot, addDoc, deleteDoc, doc, updateDoc, orderBy } from 'firebase/firestore';
import { Operation, Setting } from '../types';
import { 
  Plus, 
  Search, 
  Filter, 
  Printer, 
  Download, 
  MoreVertical, 
  User, 
  Calendar, 
  Phone, 
  ClipboardList,
  Edit2,
  Trash2,
  X,
  ChevronRight,
  Package
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { format } from 'date-fns';

interface OperationListProps {
  settings: Setting;
  globalSearch?: string;
}

const COMMON_OPERATIONS = [
  "Tonsillectomy",
  "Adenoidectomy",
  "Septoplasty",
  "Rhinoplasty",
  "Myringotomy",
  "Tympanoplasty",
  "Thyroidectomy",
  "FESS (Sinus Surgery)",
  "Laryngoscopy",
  "Endoscopy",
  "Custom"
];

export default function OperationList({ settings, globalSearch = '' }: OperationListProps) {
  const [operations, setOperations] = useState<Operation[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingOp, setEditingOp] = useState<Operation | null>(null);
  const [showCustomOp, setShowCustomOp] = useState(false);

  // Form State
  const [formData, setFormData] = useState<Partial<Operation>>({
    patientName: '',
    patientAge: undefined,
    operationType: '',
    operationDate: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
    contactNumber: '',
    notes: '',
    packageType: 'standard',
    packagePrice: undefined,
  });

  useEffect(() => {
    if (!auth.currentUser) return;
    
    const q = query(
      collection(db, 'operations'),
      where('createdBy', '==', auth.currentUser.uid),
      orderBy('operationDate', 'desc')
    );

    const unsub = onSnapshot(q, (snap) => {
      setOperations(snap.docs.map(d => ({ id: d.id, ...d.data() } as Operation)));
      setLoading(false);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'operations');
    });

    return () => unsub();
  }, []);

  const filteredOps = useMemo(() => {
    const activeSearch = globalSearch || search;
    return operations.filter(op => {
      const matchesSearch = (op.patientName?.toLowerCase() || '').includes(activeSearch.toLowerCase()) ||
                          (op.operationType?.toLowerCase() || '').includes(activeSearch.toLowerCase());
      const matchesDate = dateFilter ? op.operationDate.startsWith(dateFilter) : true;
      return matchesSearch && matchesDate;
    });
  }, [operations, search, globalSearch, dateFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;

    if (!formData.operationType) {
      toast.error('Please select an operation type');
      return;
    }

    const opPrice = formData.packageType === 'custom' 
      ? Number(formData.packagePrice) 
      : settings[`${formData.packageType || 'standard'}PackagePrice` as keyof Setting] as number;

    const opData = {
      ...formData,
      packagePrice: opPrice,
      updatedAt: new Date().toISOString(),
    };

    try {
      if (editingOp) {
        await updateDoc(doc(db, 'operations', editingOp.id!), opData);
        toast.success('Operation updated successfully');
      } else {
        await addDoc(collection(db, 'operations'), {
          ...opData,
          createdAt: new Date().toISOString(),
          createdBy: auth.currentUser.uid,
        });
        toast.success('Operation scheduled successfully');
      }
      setIsAddModalOpen(false);
      setEditingOp(null);
      resetForm();
    } catch (err) {
      handleFirestoreError(err, editingOp ? OperationType.UPDATE : OperationType.CREATE, 'operations');
    }
  };

  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string, name: string } | null>(null);

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    const { id, name } = deleteConfirm;
    
    const deleteId = toast.loading('Deleting schedule...');
    try {
      await deleteDoc(doc(db, 'operations', id));
      toast.success(`${name}'s schedule has been deleted`, { id: deleteId });
      
      // If we were in the modal, close it
      setIsAddModalOpen(false);
      setEditingOp(null);
      setDeleteConfirm(null);
    } catch (err: any) {
      console.error('Delete error:', err);
      toast.error('Failed to delete schedule: ' + (err.message || 'Unknown error'), { id: deleteId });
      handleFirestoreError(err, OperationType.DELETE, 'operations');
    }
  };

  const resetForm = () => {
    setFormData({
      patientName: '',
      patientAge: undefined,
      operationType: '',
      operationDate: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
      contactNumber: '',
      notes: '',
      packageType: 'standard',
      packagePrice: undefined,
    });
    setShowCustomOp(false);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExport = () => {
    const csvContent = "data:text/csv;charset=utf-8," 
      + "Date,Patient,Age,Type,Package,Price\n"
      + filteredOps.map(op => `${format(new Date(op.operationDate), 'yyy-MM-dd')},${op.patientName},${op.patientAge},${op.operationType},${op.packageType},${op.packagePrice}`).join("\n");
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `operations_${format(new Date(), 'yyyy-MM-dd')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Quick Actions */}
      <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center justify-between no-print">
        <div className="flex flex-wrap gap-3">
          <div className="relative group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-cyan-500 transition-colors" />
            <input 
              type="text" 
              placeholder="Search patient or type..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:ring-2 focus:ring-cyan-500 outline-none min-w-[300px] shadow-sm transform transition-all focus:scale-[1.02]"
            />
          </div>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input 
              type="date" 
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 outline-none shadow-sm focus:ring-2 focus:ring-cyan-500"
            />
          </div>
        </div>

        <div className="flex gap-3 w-full lg:w-auto">
          <button 
            onClick={handleExport}
            className="flex-1 lg:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 transition-colors font-medium"
          >
            <Download className="w-4 h-4" />
            Export
          </button>
          <button 
            onClick={handlePrint}
            className="flex-1 lg:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 transition-colors font-medium"
          >
            <Printer className="w-4 h-4" />
            Print
          </button>
          <button 
            onClick={() => { resetForm(); setIsAddModalOpen(true); }}
            className="flex-1 lg:flex-none flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold shadow-lg shadow-cyan-500/20 transform hover:scale-105 active:scale-95 transition-all"
          >
            <Plus className="w-5 h-5" />
            New Schedule
          </button>
        </div>
      </div>

      {/* Operations Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {loading ? (
          Array(4).fill(0).map((_, i) => (
            <div key={i} className="h-64 rounded-3xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
          ))
        ) : filteredOps.length > 0 ? (
            filteredOps.map((op, idx) => (
            <motion.div
              layout
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              key={op.id}
              className="bg-white dark:bg-slate-900 p-6 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800 hover:shadow-2xl hover:-translate-y-1 transition-all duration-500 group relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/5 blur-3xl rounded-full -mr-16 -mt-16 group-hover:bg-cyan-500/10 transition-colors" />
              
              <div className="flex items-start justify-between relative z-10">
                <div className="flex gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center border border-slate-100 dark:border-slate-700 shadow-inner group-hover:bg-cyan-50 transition-colors">
                    <User className="text-slate-400 group-hover:text-cyan-600 transition-colors w-7 h-7" />
                  </div>
                  <div>
                    <h4 className="text-xl font-black text-slate-900 dark:text-white tracking-tight group-hover:text-blue-600 transition-colors">{op.patientName}</h4>
                    <div className="flex items-center gap-2 text-slate-500 text-xs mt-1 font-bold uppercase tracking-widest">
                      <span>{op.patientAge} Yrs</span>
                      <span className="w-1 h-1 rounded-full bg-slate-300" />
                      <span className="text-cyan-600 dark:text-cyan-400 underline decoration-cyan-500/30 underline-offset-4">{op.operationType}</span>
                    </div>
                  </div>
                </div>
                <div className="flex flex-col items-end">
                  <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border ${
                    op.packageType === 'premium' ? 'bg-indigo-50 text-indigo-600 border-indigo-100 shadow-indigo-100/50' :
                    op.packageType === 'standard' ? 'bg-blue-50 text-blue-600 border-blue-100 shadow-blue-100/50' :
                    op.packageType === 'basic' ? 'bg-cyan-50 text-cyan-600 border-cyan-100 shadow-cyan-100/50' :
                    'bg-slate-50 text-slate-600 border-slate-200'
                  } shadow-lg transition-transform group-hover:scale-105`}>
                    {op.packageType}
                  </span>
                  <p className="text-xl font-black mt-3 text-slate-900 dark:text-white tracking-tighter">৳{op.packagePrice.toLocaleString()}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mt-8 pb-6 border-b border-slate-100 dark:border-slate-800 relative z-10">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center border border-slate-100 dark:border-slate-700">
                    <Calendar className="w-5 h-5 text-slate-400" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[10px] uppercase font-black text-slate-400 tracking-tighter">Date & Time</span>
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{format(new Date(op.operationDate), 'MMM dd, yyyy · HH:mm')}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center border border-slate-100 dark:border-slate-700">
                    <Phone className="w-5 h-5 text-slate-400" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[10px] uppercase font-black text-slate-400 tracking-tighter">Contact</span>
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{op.contactNumber}</span>
                  </div>
                </div>
              </div>

              {op.notes && (
                <div className="mt-4 flex gap-3 text-xs text-slate-500 font-medium bg-slate-50 dark:bg-slate-800/30 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 relative z-10">
                  <ClipboardList className="w-4 h-4 mt-0.5 flex-shrink-0 text-slate-400" />
                  <p className="line-clamp-2 leading-relaxed">{op.notes}</p>
                </div>
              )}

              <div className="mt-6 flex items-center justify-between no-print relative z-10">
                <div className="flex items-center gap-2">
                   <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)] animate-pulse" />
                   <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Active Schedule</span>
                </div>
                <div className="flex gap-2">
                  <button 
                    onClick={(e) => { 
                      e.stopPropagation();
                      const isCustom = !COMMON_OPERATIONS.includes(op.operationType);
                      setEditingOp(op); 
                      setFormData(op); 
                      setShowCustomOp(isCustom);
                      setIsAddModalOpen(true); 
                    }}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-all shadow-sm"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={(e) => { e.stopPropagation(); setDeleteConfirm({ id: op.id!, name: op.patientName }); }}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all shadow-sm"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          ))
        ) : (
          <div className="col-span-full py-20 flex flex-col items-center justify-center text-slate-400 space-y-4">
            <ClipboardList className="w-16 h-16 opacity-20" />
            <p className="text-lg">No operations found. Start by scheduling one.</p>
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      <AnimatePresence>
        {isAddModalOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAddModalOpen(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm shadow-2xl"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-3xl overflow-hidden border border-slate-100 dark:border-slate-800"
            >
              <div className="p-8 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/30">
                <div>
                  <h3 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                    <span className="w-2 h-6 bg-cyan-500 rounded-full"></span>
                    {editingOp ? 'Update Schedule' : 'New Schedule'}
                  </h3>
                  <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">Procedure Details</p>
                </div>
                <button 
                  onClick={() => setIsAddModalOpen(false)} 
                  className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full text-slate-400 hover:text-slate-900 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-8 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2 col-span-full">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Patient Full Name</label>
                    <input
                      type="text"
                      value={formData.patientName}
                      onChange={(e) => setFormData({ ...formData, patientName: e.target.value })}
                      className="w-full px-5 py-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 outline-none focus:ring-2 focus:ring-cyan-500 transition-all font-bold placeholder:text-slate-300 shadow-inner"
                      placeholder="e.g. Aisha Rahman"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Patient Age</label>
                    <input
                      type="number"
                      value={formData.patientAge || ''}
                      onChange={(e) => setFormData({ ...formData, patientAge: parseInt(e.target.value) })}
                      className="w-full px-5 py-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 outline-none focus:ring-2 focus:ring-cyan-500 transition-all font-bold shadow-inner"
                      placeholder="Years"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Contact Number</label>
                    <input
                      type="tel"
                      value={formData.contactNumber}
                      onChange={(e) => setFormData({ ...formData, contactNumber: e.target.value })}
                      className="w-full px-5 py-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 outline-none focus:ring-2 focus:ring-cyan-500 transition-all font-bold shadow-inner"
                      placeholder="+880..."
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Operation Type</label>
                    <div className="space-y-3">
                      <select
                        value={showCustomOp ? 'Custom' : formData.operationType}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === 'Custom') {
                            setShowCustomOp(true);
                            setFormData({ ...formData, operationType: '' });
                          } else {
                            setShowCustomOp(false);
                            setFormData({ ...formData, operationType: val });
                          }
                        }}
                        className="w-full px-5 py-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 outline-none focus:ring-2 focus:ring-cyan-500 transition-all font-bold shadow-inner"
                        required
                      >
                        <option value="" disabled>Select Procedure...</option>
                        {COMMON_OPERATIONS.map(op => (
                          <option key={op} value={op}>{op}</option>
                        ))}
                      </select>
                      
                      {showCustomOp && (
                        <motion.input
                          initial={{ opacity: 0, y: -10 }}
                          animate={{ opacity: 1, y: 0 }}
                          type="text"
                          value={formData.operationType}
                          onChange={(e) => setFormData({ ...formData, operationType: e.target.value })}
                          className="w-full px-5 py-4 rounded-2xl bg-blue-50/50 dark:bg-blue-900/10 border-2 border-blue-100 dark:border-blue-800 outline-none focus:ring-2 focus:ring-blue-500 transition-all font-bold placeholder:text-slate-400"
                          placeholder="Type custom procedure name..."
                          required
                        />
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Schedule Date</label>
                    <input
                      type="datetime-local"
                      value={formData.operationDate}
                      onChange={(e) => setFormData({ ...formData, operationDate: e.target.value })}
                      className="w-full px-5 py-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 outline-none focus:ring-2 focus:ring-cyan-500 transition-all font-bold shadow-inner"
                      required
                    />
                  </div>

                  <div className="space-y-2 col-span-full">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 font-black">Select Package</label>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      {(['basic', 'standard', 'premium', 'custom'] as const).map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => {
                            const newPrice = p === 'custom' ? (formData.packagePrice || 0) : settings[`${p}PackagePrice` as keyof Setting] as number;
                            setFormData({ ...formData, packageType: p, packagePrice: newPrice });
                          }}
                          className={`flex flex-col items-center p-5 rounded-2xl border-2 transition-all group ${
                            formData.packageType === p 
                            ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-900/20 shadow-lg shadow-blue-500/10' 
                            : 'border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30 grayscale hover:grayscale-0'
                          }`}
                        >
                          <Package className={`w-6 h-6 mb-2 ${formData.packageType === p ? 'text-blue-600 scale-110 animate-bounce' : 'text-slate-400'}`} />
                          <span className="text-[10px] uppercase font-black text-slate-900 dark:text-white tracking-tighter">
                            {p === 'custom' ? 'Custom' : settings[`${p}PackageName` as keyof Setting] as string}
                          </span>
                          {p !== 'custom' && (
                            <span className="text-xs font-black text-blue-600">৳{ (settings[`${p}PackagePrice` as keyof Setting] as number).toLocaleString()}</span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  {formData.packageType === 'custom' && (
                    <div className="space-y-2 col-span-full animate-in slide-in-from-top duration-300">
                      <label className="text-[10px] font-black uppercase tracking-widest text-blue-500">Manual Amount (৳)</label>
                      <input
                        type="number"
                        value={formData.packagePrice || ''}
                        onChange={(e) => setFormData({ ...formData, packagePrice: parseInt(e.target.value) })}
                        className="w-full px-5 py-4 rounded-2xl bg-blue-50/30 dark:bg-blue-900/10 border-2 border-blue-200 dark:border-blue-800 outline-none focus:ring-2 focus:ring-blue-500 transition-all font-black text-blue-600 text-lg shadow-inner"
                        placeholder="Enter custom amount..."
                        required={formData.packageType === 'custom'}
                      />
                    </div>
                  )}

                  <div className="space-y-2 col-span-full">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Clinical Notes</label>
                    <textarea
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      rows={3}
                      className="w-full px-5 py-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 outline-none focus:ring-2 focus:ring-cyan-500 transition-all font-bold shadow-inner"
                      placeholder="Add any specific requirements..."
                    />
                  </div>
                </div>

                <div className="flex gap-4 pt-4">
                  {editingOp && (
                    <button
                      type="button"
                      onClick={() => setDeleteConfirm({ id: editingOp.id!, name: editingOp.patientName })}
                      className="flex-1 py-4 px-6 rounded-2xl border-2 border-rose-100 dark:border-rose-900/30 font-black text-xs uppercase tracking-widest text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950 transition-all flex items-center justify-center gap-2"
                    >
                      <Trash2 className="w-4 h-4" />
                      Delete
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    className="flex-1 py-4 px-6 rounded-2xl border border-slate-200 dark:border-slate-800 font-black text-xs uppercase tracking-widest text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all"
                  >
                    Discard
                  </button>
                  <button
                    type="submit"
                    className="flex-[2] py-4 px-6 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-700 text-white font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-500/30 hover:scale-[1.02] active:scale-[0.98] transition-all"
                  >
                    {editingOp ? 'Update Schedule' : 'Schedule Procedure'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      
      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteConfirm && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDeleteConfirm(null)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-[2rem] p-8 shadow-3xl text-center"
            >
              <div className="w-20 h-20 bg-rose-50 dark:bg-rose-900/20 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <Trash2 className="w-10 h-10 text-rose-500" />
              </div>
              <h3 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight mb-2">Delete Schedule?</h3>
              <p className="text-slate-500 dark:text-slate-400 font-medium mb-8">
                Are you sure you want to delete the schedule for <span className="font-bold text-slate-900 dark:text-white">{deleteConfirm.name}</span>? This action cannot be undone.
              </p>
              <div className="flex gap-4">
                <button
                  onClick={() => setDeleteConfirm(null)}
                  className="flex-1 py-4 rounded-2xl border border-slate-200 dark:border-slate-800 font-black text-xs uppercase tracking-widest text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  className="flex-1 py-4 rounded-2xl bg-rose-500 text-white font-black text-xs uppercase tracking-widest shadow-lg shadow-rose-500/20 hover:bg-rose-600 transition-all"
                >
                  Delete Now
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <style>{`
        @media print {
          .glass-card {
            background: white !important;
            border: 1px solid #eee !important;
            box-shadow: none !important;
            margin-bottom: 1rem;
            break-inside: avoid;
          }
        }
      `}</style>
    </div>
  );
}
