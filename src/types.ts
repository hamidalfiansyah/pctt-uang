export type PaymentStatus = 'BELUM_BAYAR' | 'BELUM_LUNAS' | 'LUNAS';
export type PaymentMethod = 'Tunai' | 'Transfer' | 'Lainnya';
export type CategoryStatus = 'active' | 'inactive';

export interface AppSettings {
  organizationName: string;
  updatedAt: string;
}

export interface TargetHistoryEntry {
  id: number;
  participantTargetId: number;
  oldTarget: number;
  newTarget: number;
  changeNote: string;
  changedAt: string;
}

export interface PersonSummary {
  id: number;
  name: string;
  phone: string;
  notes: string;
  categoryCount: number;
  totalTarget: number;
  totalPaid: number;
  remaining: number;
  overpayment: number;
  progress: number;
  status: PaymentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CategorySummary {
  id: number;
  name: string;
  description: string;
  startDate: string;
  endDate: string | null;
  status: CategoryStatus;
  participantCount: number;
  enrolledPersonIds: number[];
  paidCount: number;
  partialCount: number;
  unpaidCount: number;
  totalTarget: number;
  totalCollected: number;
  totalRemaining: number;
  totalOverpayment: number;
  progress: number;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryParticipantRow {
  targetId: number;
  personId: number;
  name: string;
  phone: string;
  notes: string;
  targetAmount: number;
  totalPaid: number;
  remaining: number;
  overpayment: number;
  progress: number;
  status: PaymentStatus;
  paymentCount: number;
  lastPaymentDate: string | null;
}

export interface PaymentRecord {
  id: number;
  personId: number;
  personName: string;
  categoryId: number;
  categoryName: string;
  amount: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  description: string;
  isOverpayment: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryDetailResponse {
  category: CategorySummary;
  participants: CategoryParticipantRow[];
  payments: PaymentRecord[];
}

export interface PersonCategoryBreakdown {
  targetId: number;
  categoryId: number;
  categoryName: string;
  categoryStatus: CategoryStatus;
  targetAmount: number;
  totalPaid: number;
  remaining: number;
  overpayment: number;
  progress: number;
  status: PaymentStatus;
  payments: PaymentRecord[];
  targetHistory: TargetHistoryEntry[];
}

export interface PersonDetailResponse {
  person: {
    id: number;
    name: string;
    phone: string;
    notes: string;
    createdAt: string;
    updatedAt: string;
  };
  totals: {
    totalTarget: number;
    totalPaid: number;
    remaining: number;
    overpayment: number;
    progress: number;
    status: PaymentStatus;
  };
  categories: PersonCategoryBreakdown[];
}

export interface DashboardResponse {
  selectedCategoryId: number | null;
  summary: {
    totalTarget: number;
    totalCollected: number;
    totalRemaining: number;
    totalOverpayment: number;
    totalPeople: number;
    paidCount: number;
    partialCount: number;
    unpaidCount: number;
    activeCategoriesCount: number;
    progress: number;
  };
  categories: CategorySummary[];
  recentPayments: PaymentRecord[];
}

export type ReportMode = 'category' | 'person';

export interface ReportCategoryResponse {
  mode: 'category';
  organizationName: string;
  category: CategorySummary;
  paidParticipants: CategoryParticipantRow[];
  partialParticipants: CategoryParticipantRow[];
  unpaidParticipants: CategoryParticipantRow[];
  payments: PaymentRecord[];
}

export interface ReportPersonResponse {
  mode: 'person';
  organizationName: string;
  person: PersonDetailResponse['person'];
  totals: PersonDetailResponse['totals'];
  categories: PersonCategoryBreakdown[];
  payments: PaymentRecord[];
}
