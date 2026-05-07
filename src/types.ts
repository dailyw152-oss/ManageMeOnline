export interface Setting {
  basicPackageName: string;
  basicPackagePrice: number;
  standardPackageName: string;
  standardPackagePrice: number;
  premiumPackageName: string;
  premiumPackagePrice: number;
}

export interface Operation {
  id?: string;
  patientName: string;
  patientAge?: number;
  operationType: string;
  operationDate: string;
  contactNumber: string;
  notes?: string;
  packageType: 'basic' | 'standard' | 'premium' | 'custom';
  packagePrice: number;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface ExpenseCategory {
  id?: string;
  name: string;
  createdAt: string;
  createdBy: string;
}

export interface Expense {
  id?: string;
  categoryId: string;
  title: string;
  amount: number;
  date: string;
  description?: string;
  createdAt: string;
  createdBy: string;
}

export type View = 'dashboard' | 'operations' | 'expenses' | 'settings';
