import React, { useState, useEffect, useMemo } from 'react';
import { db, auth, OperationType, handleFirestoreError } from '../lib/firebase';
import { collection, query, where, onSnapshot, addDoc, deleteDoc, doc, updateDoc, orderBy } from 'firebase/firestore';
import { Expense, ExpenseCategory } from '../types';
import { 
  Plus, 
  Trash2, 
  Edit2, 
  X, 
  ReceiptIndianRupee, 
  Calendar, 
  Tag, 
  FileText,
  ChevronRight,
  TrendingDown,
  MoreVertical,
  Layers,
  Search,
  Filter
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { format } from 'date-fns';

export default function ExpenseManager({ globalSearch = '' }: { globalSearch?: string }) {
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCatModalOpen, setIsCatModalOpen] = useState(false);
  const [isExpModalOpen, setIsExpModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | 'all'>('all');
  const [editingExp, setEditingExp] = useState<Expense | null>(null);
  const [search, setSearch] = useState('');
  const [showCustomCategory, setShowCustomCategory] = useState(false);
  const [customCategoryName, setCustomCategoryName] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string, title: string } | null>(null);

  // Form States
  const [catName, setCatName] = useState('');
  const [expForm, setExpForm] = useState<Partial<Expense>>({
    title: '',
    amount: 0,
    date: format(new Date(), 'yyyy-MM-dd'),
    categoryId: '',
    description: '',
  });

  useEffect(() => {
    if (!auth.currentUser) return;

    const qCat = query(collection(db, 'expenseCategories'), where('createdBy', '==', auth.currentUser.uid), orderBy('createdAt', 'desc'));
    const qExp = query(collection(db, 'expenses'), where('createdBy', '==', auth.currentUser.uid), orderBy('date', 'desc'));

    const unsubCat = onSnapshot(qCat, (snap) => {
      setCategories(snap.docs.map(d => ({ id: d.id, ...d.data() } as ExpenseCategory)));
    });

    const unsubExp = onSnapshot(qExp, (snap) => {
      setExpenses(snap.docs.map(d => ({ id: d.id, ...d.data() } as Expense)));
      setLoading(false);
    });

    return () => { unsubCat(); unsubExp(); };
  }, []);

  const filteredExpenses = useMemo(() => {
    const activeSearch = globalSearch || search;
    return expenses.filter(exp => {
      const matchesCat = selectedCategory === 'all' || exp.categoryId === selectedCategory;
      const matchesSearch = exp.title.toLowerCase().includes(activeSearch.toLowerCase()) || 
                          exp.description?.toLowerCase().includes(activeSearch.toLowerCase());
      return matchesCat && matchesSearch;
    });
  }, [expenses, selectedCategory, search, globalSearch]);

  const findOrCreateCategory = async (name: string) => {
    if (!auth.currentUser) return null;
    
    const normalized = name.trim();
    if (!normalized) return null;

    const existing = categories.find(c => c.name.toLowerCase() === normalized.toLowerCase());
    if (existing) return existing.id!;

    try {
      const docRef = await addDoc(collection(db, 'expenseCategories'), {
        name: normalized,
        createdAt: new Date().toISOString(),
        createdBy: auth.currentUser.uid,
      });
      return docRef.id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'expenseCategories');
      return null;
    }
  };

  const totalsByCategory = useMemo(() => {
    const totals: Record<string, number> = {};
    expenses.forEach(exp => {
      totals[exp.categoryId] = (totals[exp.categoryId] || 0) + exp.amount;
    });
    return totals;
  }, [expenses]);

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;
    try {
      await addDoc(collection(db, 'expenseCategories'), {
        name: catName,
        createdAt: new Date().toISOString(),
        createdBy: auth.currentUser.uid,
      });
      setCatName('');
      setIsCatModalOpen(false);
      toast.success('Category added');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'expenseCategories');
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (!confirm('All expenses in this category will remain, but the category will be lost. Delete?')) return;
    try {
      await deleteDoc(doc(db, 'expenseCategories', id));
      toast.info('Category deleted');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'expenseCategories');
    }
  };

  const handleDeleteExpense = async () => {
    if (!deleteConfirm) return;
    const { id, title } = deleteConfirm;

    const deleteId = toast.loading('Deleting expense...');
    try {
      await deleteDoc(doc(db, 'expenses', id));
      toast.success(`${title} deleted`, { id: deleteId });
      setDeleteConfirm(null);
      setIsExpModalOpen(false);
      setEditingExp(null);
    } catch (err: any) {
      console.error('Delete error:', err);
      toast.error('Failed to delete expense: ' + (err.message || 'Unknown error'), { id: deleteId });
      handleFirestoreError(err, OperationType.DELETE, 'expenses');
    }
  };

  const handleExpenseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;

    let targetCategoryId = expForm.categoryId;

    if (showCustomCategory) {
      if (!customCategoryName.trim()) {
        toast.error('Please enter a category name');
        return;
      }
      const newId = await findOrCreateCategory(customCategoryName);
      if (!newId) return;
      targetCategoryId = newId;
    }

    if (!targetCategoryId) {
      toast.error('Please select a category');
      return;
    }

    try {
      if (editingExp) {
        await updateDoc(doc(db, 'expenses', editingExp.id!), { 
          ...expForm, 
          categoryId: targetCategoryId,
          createdAt: editingExp.createdAt 
        });
        toast.success('Expense updated');
      } else {
        await addDoc(collection(db, 'expenses'), {
          ...expForm,
          categoryId: targetCategoryId,
          createdAt: new Date().toISOString(),
          createdBy: auth.currentUser.uid,
        });
        toast.success('Expense recorded');
      }
      setIsExpModalOpen(false);
      setEditingExp(null);
      resetExpForm();
    } catch (err) {
      handleFirestoreError(err, editingExp ? OperationType.UPDATE : OperationType.CREATE, 'expenses');
    }
  };

  const resetExpForm = () => {
    setExpForm({
      title: '',
      amount: 0,
      date: format(new Date(), 'yyyy-MM-dd'),
      categoryId: selectedCategory === 'all' ? '' : selectedCategory,
      description: '',
    });
    setShowCustomCategory(false);
    setCustomCategoryName('');
  };

  return (
    <div className="flex flex-col lg:flex-row gap-8">
      {/* Categories Sidebar/Rail */}
      <div className="lg:w-80 space-y-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xl font-bold">Categories</h3>
          <button 
            onClick={() => setIsCatModalOpen(true)}
            className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-600 dark:hover:bg-cyan-500/20 transition-colors"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3">
          <button 
            onClick={() => setSelectedCategory('all')}
            className={`w-full flex items-center justify-between p-5 rounded-3xl transition-all duration-300 ${
              selectedCategory === 'all' 
              ? 'bg-blue-600 text-white shadow-xl shadow-blue-200' 
              : 'bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-slate-600 hover:border-blue-500/50 shadow-sm'
            }`}
          >
            <div className="flex items-center gap-4">
              <Layers className={selectedCategory === 'all' ? 'text-blue-200' : 'text-slate-400'} />
              <span className="font-black text-sm uppercase tracking-widest">All Ledger</span>
            </div>
            <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${selectedCategory === 'all' ? 'bg-white/20' : 'bg-slate-100 dark:bg-slate-800'}`}>
              {expenses.length}
            </span>
          </button>

          {categories.map((cat) => (
            <div key={cat.id} className="relative group">
              <button 
                onClick={() => setSelectedCategory(cat.id!)}
                className={`w-full flex items-center justify-between p-5 rounded-3xl transition-all duration-300 ${
                  selectedCategory === cat.id 
                  ? 'bg-slate-900 text-white dark:bg-slate-800 shadow-xl' 
                  : 'bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-slate-500 hover:border-blue-500/30 shadow-sm'
                }`}
              >
                <div className="flex items-center gap-4">
                  <Tag className={selectedCategory === cat.id ? 'text-cyan-400' : 'text-slate-400'} />
                  <span className="font-bold text-sm truncate max-w-[140px] tracking-tight">{cat.name}</span>
                </div>
                <div className="flex flex-col items-end">
                  <span className={`text-xs font-black ${selectedCategory === cat.id ? 'text-white' : 'text-slate-900 dark:text-white'}`}>৳{(totalsByCategory[cat.id!] || 0).toLocaleString()}</span>
                </div>
              </button>
              <button 
                onClick={() => handleDeleteCategory(cat.id!)}
                className="absolute right-[-10px] top-[-5px] opacity-0 group-hover:opacity-100 p-1.5 bg-rose-500 text-white rounded-full transition-all shadow-lg hover:rotate-90 z-20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Expenses Content */}
      <div className="flex-1 space-y-6">
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between no-print">
          <div className="relative group w-full md:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-cyan-500 transition-colors" />
            <input 
              type="text" 
              placeholder="Search expenses..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:ring-2 focus:ring-cyan-500 outline-none transform transition-all focus:scale-[1.01]"
            />
          </div>
          
          <button 
            onClick={() => { resetExpForm(); setIsExpModalOpen(true); }}
            className="w-full md:w-auto px-6 py-3 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold shadow-xl hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2"
          >
            <Plus className="w-5 h-5" />
            Add Expense
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4">
          <AnimatePresence mode="popLayout">
            {filteredExpenses.length > 0 ? (
              filteredExpenses.map((exp, idx) => (
                <motion.div
                  layout
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ delay: idx * 0.05 }}
                  key={exp.id}
                  className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex items-center justify-between group hover:shadow-2xl hover:shadow-blue-900/5 dark:hover:shadow-none transition-all duration-500 overflow-hidden relative"
                >
                  <div className="absolute top-0 right-0 w-24 h-24 bg-red-500/5 blur-2xl rounded-full -mr-12 -mt-12 group-hover:bg-red-500/10 transition-colors" />
                  
                  <div className="flex items-center gap-6 relative z-10">
                    <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-900/20 flex items-center justify-center text-rose-500 shadow-inner group-hover:scale-110 transition-transform">
                      <TrendingDown className="w-7 h-7" />
                    </div>
                    <div>
                      <h4 className="font-black text-slate-900 dark:text-white tracking-tight text-lg group-hover:text-blue-600 transition-colors">{exp.title}</h4>
                      <div className="flex items-center gap-2 mt-1 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                        <span>{format(new Date(exp.date), 'MMM dd, yyyy')}</span>
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-200" />
                        <span className="text-cyan-600 dark:text-cyan-400">
                          {categories.find(c => c.id === exp.categoryId)?.name || 'General'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-8 relative z-10">
                    <div className="text-right">
                      <p className="text-2xl font-black text-slate-900 dark:text-white tracking-tighter">-৳{exp.amount.toLocaleString()}</p>
                      {exp.description && <p className="text-[10px] text-slate-400 mt-1 font-bold italic truncate max-w-[200px]">{exp.description}</p>}
                    </div>
                    <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-all no-print transform translate-x-4 group-hover:translate-x-0">
                      <button 
                        onClick={() => { setEditingExp(exp); setExpForm(exp); setIsExpModalOpen(true); }}
                        className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-all shadow-sm"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => setDeleteConfirm({ id: exp.id!, title: exp.title })}
                        className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all shadow-sm"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              ))
            ) : (
              <div className="py-20 flex flex-col items-center justify-center text-slate-400 space-y-4">
                <ReceiptIndianRupee className="w-16 h-16 opacity-20" />
                <p className="text-lg">No expenses recorded here.</p>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Floating Add Button for Categories on Mobile */}
      <button 
        onClick={() => setIsCatModalOpen(true)}
        className="fixed bottom-8 right-8 lg:hidden w-14 h-14 rounded-full bg-cyan-500 text-white shadow-2xl flex items-center justify-center z-40"
      >
        <Plus className="w-8 h-8" />
      </button>

      {/* Expenses Modal */}
      <AnimatePresence>
        {isExpModalOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <div onClick={() => setIsExpModalOpen(false)} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-3xl overflow-hidden border border-white/20"
            >
              <div className="p-8 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <h3 className="text-2xl font-bold">{editingExp ? 'Edit Expense' : 'Log Expense'}</h3>
                <button onClick={() => setIsExpModalOpen(false)} className="p-2 hover:bg-slate-100 rounded-full">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <form onSubmit={handleExpenseSubmit} className="p-8 space-y-5">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Expense Title</label>
                  <input
                    type="text"
                    value={expForm.title}
                    onChange={(e) => setExpForm({ ...expForm, title: e.target.value })}
                    className="w-full px-5 py-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 outline-none focus:ring-2 focus:ring-cyan-500 font-medium"
                    placeholder="e.g. Surgical Equipment"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Amount (BDT)</label>
                    <input
                      type="number"
                      value={expForm.amount}
                      onChange={(e) => setExpForm({ ...expForm, amount: parseFloat(e.target.value) })}
                      className="w-full px-5 py-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 outline-none focus:ring-2 focus:ring-cyan-500 font-medium"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Date</label>
                    <input
                      type="date"
                      value={expForm.date}
                      onChange={(e) => setExpForm({ ...expForm, date: e.target.value })}
                      className="w-full px-5 py-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 outline-none focus:ring-2 focus:ring-cyan-500 font-medium"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Category</label>
                  <div className="space-y-3">
                    <select
                      value={showCustomCategory ? 'custom' : expForm.categoryId}
                      onChange={(e) => {
                        if (e.target.value === 'custom') {
                          setShowCustomCategory(true);
                        } else {
                          setShowCustomCategory(false);
                          setExpForm({ ...expForm, categoryId: e.target.value });
                        }
                      }}
                      className="w-full px-5 py-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 outline-none focus:ring-2 focus:ring-cyan-500 font-medium appearance-none"
                      required
                    >
                      <option value="" disabled>Select a category...</option>
                      {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                      <option value="custom">+ Add Custom Category</option>
                    </select>

                    {showCustomCategory && (
                      <motion.input
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        type="text"
                        value={customCategoryName}
                        onChange={(e) => setCustomCategoryName(e.target.value)}
                        className="w-full px-5 py-3.5 rounded-2xl bg-blue-50 dark:bg-blue-900/10 border-2 border-blue-100 dark:border-blue-800 outline-none focus:ring-2 focus:ring-blue-500 font-medium placeholder:text-slate-400"
                        placeholder="Type custom category name..."
                        required
                        autoFocus
                      />
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Description (Optional)</label>
                  <textarea
                    value={expForm.description}
                    onChange={(e) => setExpForm({ ...expForm, description: e.target.value })}
                    rows={2}
                    className="w-full px-5 py-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 outline-none focus:ring-2 focus:ring-cyan-500 font-medium"
                    placeholder="Brief details..."
                  />
                </div>

                <div className="flex gap-4 pt-4">
                  {editingExp && (
                    <button
                      type="button"
                      onClick={() => setDeleteConfirm({ id: editingExp.id!, title: editingExp.title })}
                      className="flex-1 py-4 px-6 rounded-2xl border-2 border-rose-100 dark:border-rose-900/30 font-black text-xs uppercase tracking-widest text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950 transition-all flex items-center justify-center gap-2"
                    >
                      <Trash2 className="w-4 h-4" />
                      Delete
                    </button>
                  )}
                  <button
                    type="submit"
                    className="flex-1 py-4 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-black shadow-xl hover:scale-[1.02] active:scale-[0.98] transition-all"
                  >
                    {editingExp ? 'Confirm Changes' : 'Record Expense'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Category Modal */}
      <AnimatePresence>
        {isCatModalOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <div onClick={() => setIsCatModalOpen(false)} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-[2rem] p-8 shadow-3xl"
            >
              <h3 className="text-xl font-bold mb-6">New Category</h3>
              <form onSubmit={handleAddCategory} className="space-y-4">
                <input
                  type="text"
                  autoFocus
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  className="w-full px-5 py-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 outline-none focus:ring-2 focus:ring-cyan-500 font-medium"
                  placeholder="Category name..."
                  required
                />
                <div className="flex gap-3">
                  <button type="button" onClick={() => setIsCatModalOpen(false)} className="flex-1 py-3 rounded-xl border border-slate-200 font-bold">Cancel</button>
                  <button type="submit" className="flex-2 py-3 px-6 rounded-xl bg-cyan-500 text-white font-bold">Create</button>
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
              className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-[2rem] p-8 shadow-3xl text-center"
            >
              <div className="w-20 h-20 bg-rose-50 dark:bg-rose-900/20 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <Trash2 className="w-10 h-10 text-rose-500" />
              </div>
              <h3 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight mb-2">Delete Expense?</h3>
              <p className="text-slate-500 dark:text-slate-400 font-medium mb-8">
                Are you sure you want to delete <span className="font-bold text-slate-900 dark:text-white">{deleteConfirm.title}</span>? This action cannot be undone.
              </p>
              <div className="flex gap-4">
                <button
                  onClick={() => setDeleteConfirm(null)}
                  className="flex-1 py-4 rounded-2xl border border-slate-200 dark:border-slate-800 font-black text-xs uppercase tracking-widest text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteExpense}
                  className="flex-1 py-4 rounded-2xl bg-rose-500 text-white font-black text-xs uppercase tracking-widest shadow-lg shadow-rose-500/20 hover:bg-rose-600 transition-all"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
