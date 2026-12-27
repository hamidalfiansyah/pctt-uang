import { z } from 'zod';
import type {
  AppSettings,
  CategoryDetailResponse,
  CategoryParticipantRow,
  CategoryStatus,
  CategorySummary,
  DashboardResponse,
  PaymentMethod,
  PaymentRecord,
  PaymentStatus,
  PersonCategoryBreakdown,
  PersonDetailResponse,
  PersonSummary,
  ReportCategoryResponse,
  ReportPersonResponse,
  TargetHistoryEntry,
} from '../types';

const STORAGE_KEY = 'iuran_local_data_v1';
const MAX_BACKUP_BYTES = 10 * 1024 * 1024; // 10 MB

export class LocalDataError extends Error {
  code?: string;
  details?: Record<string, unknown>;

  constructor(
    message: string,
    code?: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'LocalDataError';
    this.code = code;
    this.details = details;
  }
}

interface StoredPerson {
  id: number;
  name: string;
  phone: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

interface StoredCategory {
  id: number;
  name: string;
  description: string;
  startDate: string;
  endDate: string | null;
  status: CategoryStatus;
  createdAt: string;
  updatedAt: string;
}

interface StoredTarget {
  id: number;
  personId: number;
  categoryId: number;
  targetAmount: number;
  createdAt: string;
  updatedAt: string;
}

interface StoredTargetHistory {
  id: number;
  participantTargetId: number;
  oldTarget: number;
  newTarget: number;
  changeNote: string;
  changedAt: string;
}

interface StoredPayment {
  id: number;
  personId: number;
  categoryId: number;
  amount: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  description: string;
  isOverpayment: boolean;
  createdAt: string;
  updatedAt: string;
}

interface StoredDatabase {
  version: 1;
  nextIds: {
    people: number;
    categories: number;
    targets: number;
    targetHistory: number;
    payments: number;
  };
  settings: AppSettings;
  people: StoredPerson[];
  categories: StoredCategory[];
  targets: StoredTarget[];
  targetHistory: StoredTargetHistory[];
  payments: StoredPayment[];
}

export interface BackupSummary {
  exportedAt: string;
  organizationName: string;
  peopleCount: number;
  categoriesCount: number;
  targetsCount: number;
  paymentsCount: number;
  data: StoredDatabase;
}

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

const backupSchema = z.object({
  version: z.literal(1).optional(),
  exportedAt: z.string().optional(),
  settings: z.object({
    organizationName: z.string().trim().min(1).max(80),
    updatedAt: z.string().min(1),
  }),
  people: z.array(
    z.object({
      id: z.number().int().positive(),
      name: z.string().trim().min(1).max(120),
      phone: z.string().max(40).default(''),
      notes: z.string().max(500).default(''),
      createdAt: z.string().min(1),
      updatedAt: z.string().min(1),
    }),
  ),
  categories: z.array(
    z.object({
      id: z.number().int().positive(),
      name: z.string().trim().min(1).max(120),
      description: z.string().max(1000).default(''),
      startDate: z.string().regex(isoDateRegex),
      endDate: z.string().regex(isoDateRegex).nullable().optional(),
      status: z.enum(['active', 'inactive']),
      createdAt: z.string().min(1),
      updatedAt: z.string().min(1),
    }),
  ),
  targets: z.array(
    z.object({
      id: z.number().int().positive(),
      personId: z.number().int().positive(),
      categoryId: z.number().int().positive(),
      targetAmount: z.number().finite().positive(),
      createdAt: z.string().min(1),
      updatedAt: z.string().min(1),
    }),
  ),
  targetHistory: z.array(
    z.object({
      id: z.number().int().positive(),
      participantTargetId: z.number().int().positive(),
      oldTarget: z.number().finite().nonnegative(),
      newTarget: z.number().finite().positive(),
      changeNote: z.string().max(300).default(''),
      changedAt: z.string().min(1),
    }),
  ),
  payments: z.array(
    z.object({
      id: z.number().int().positive(),
      personId: z.number().int().positive(),
      categoryId: z.number().int().positive(),
      amount: z.number().finite().positive(),
      paymentDate: z.string().regex(isoDateRegex),
      paymentMethod: z.enum(['Tunai', 'Transfer', 'Lainnya']),
      description: z.string().max(300).default(''),
      isOverpayment: z.boolean().default(false),
      createdAt: z.string().min(1),
      updatedAt: z.string().min(1),
    }),
  ),
});

function createEmptyDb(): StoredDatabase {
  return {
    version: 1,
    nextIds: {
      people: 1,
      categories: 1,
      targets: 1,
      targetHistory: 1,
      payments: 1,
    },
    settings: {
      organizationName: 'Catatan Kas',
      updatedAt: new Date().toISOString(),
    },
    people: [],
    categories: [],
    targets: [],
    targetHistory: [],
    payments: [],
  };
}

function nextIdFromRows(rows: { id: number }[], currentNext = 1): number {
  let maxId = 0;
  for (const r of rows) {
    if (Number.isInteger(r.id) && r.id > maxId) {
      maxId = r.id;
    }
  }
  return Math.max(currentNext, maxId + 1);
}

function readDb(): StoredDatabase {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createEmptyDb();
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyDb();

    const parsed = JSON.parse(raw) as Partial<StoredDatabase>;
    if (!parsed || typeof parsed !== 'object') return createEmptyDb();

    const people = Array.isArray(parsed.people) ? parsed.people : [];
    const categories = Array.isArray(parsed.categories) ? parsed.categories : [];
    const targets = Array.isArray(parsed.targets) ? parsed.targets : [];
    const targetHistory = Array.isArray(parsed.targetHistory)
      ? parsed.targetHistory
      : [];
    const payments = Array.isArray(parsed.payments) ? parsed.payments : [];

    const orgName =
      typeof parsed.settings?.organizationName === 'string' &&
      parsed.settings.organizationName.trim()
        ? (parsed.settings.organizationName.trim().toUpperCase() === 'IURAN' ? 'Catatan Kas' : parsed.settings.organizationName.trim())
        : 'Catatan Kas';
    const updatedAt =
      typeof parsed.settings?.updatedAt === 'string' && parsed.settings.updatedAt
        ? parsed.settings.updatedAt
        : new Date().toISOString();

    return {
      version: 1,
      nextIds: {
        people: nextIdFromRows(people, parsed.nextIds?.people ?? 1),
        categories: nextIdFromRows(categories, parsed.nextIds?.categories ?? 1),
        targets: nextIdFromRows(targets, parsed.nextIds?.targets ?? 1),
        targetHistory: nextIdFromRows(
          targetHistory,
          parsed.nextIds?.targetHistory ?? 1,
        ),
        payments: nextIdFromRows(payments, parsed.nextIds?.payments ?? 1),
      },
      settings: { organizationName: orgName, updatedAt },
      people,
      categories,
      targets,
      targetHistory,
      payments,
    };
  } catch {
    return createEmptyDb();
  }
}

function writeDb(db: StoredDatabase): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      throw new LocalDataError(
        'Penyimpanan browser tidak tersedia pada perangkat ini.',
      );
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch (err) {
    if (err instanceof LocalDataError) throw err;
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED');
    if (isQuota) {
      throw new LocalDataError(
        'Ruang penyimpanan browser penuh. Hapus data lama atau unduh cadangan terlebih dahulu.',
      );
    }
    throw new LocalDataError('Gagal menyimpan data ke penyimpanan perangkat.');
  }
}

function pairKey(personId: number, categoryId: number): string {
  return `${personId}:${categoryId}`;
}

export function computeStatusMetrics(
  targetAmount: number,
  totalPaid: number,
): {
  remaining: number;
  overpayment: number;
  progress: number;
  status: PaymentStatus;
} {
  const safeTarget = Math.max(0, Number(targetAmount) || 0);
  const safePaid = Math.max(0, Number(totalPaid) || 0);
  const remaining = Math.max(0, safeTarget - safePaid);
  const overpayment = Math.max(0, safePaid - safeTarget);

  let progress = 0;
  if (safeTarget > 0) {
    progress = Math.round((safePaid / safeTarget) * 1000) / 10;
  } else if (safePaid > 0) {
    progress = 100;
  }

  let status: PaymentStatus = 'BELUM_BAYAR';
  if (safePaid === 0) {
    status = 'BELUM_BAYAR';
  } else if (safePaid < safeTarget) {
    status = 'BELUM_LUNAS';
  } else {
    status = 'LUNAS';
  }

  return { remaining, overpayment, progress, status };
}

function sortedPeople(rows: StoredPerson[]): StoredPerson[] {
  return [...rows].sort((a, b) => {
    const cmp = a.name.localeCompare(b.name, 'id');
    return cmp !== 0 ? cmp : a.id - b.id;
  });
}

function sortedCategories(rows: StoredCategory[]): StoredCategory[] {
  return [...rows].sort((a, b) => {
    if (a.createdAt !== b.createdAt) {
      return b.createdAt.localeCompare(a.createdAt);
    }
    return b.id - a.id;
  });
}

function sortedPayments(rows: StoredPayment[]): StoredPayment[] {
  return [...rows].sort((a, b) => {
    if (a.paymentDate !== b.paymentDate) {
      return b.paymentDate.localeCompare(a.paymentDate);
    }
    return b.id - a.id;
  });
}

function buildCategorySummaries(
  allCategories: StoredCategory[],
  allTargets: StoredTarget[],
  allPayments: StoredPayment[],
): CategorySummary[] {
  const paidByPair = new Map<string, number>();
  for (const p of allPayments) {
    const key = pairKey(p.personId, p.categoryId);
    paidByPair.set(key, (paidByPair.get(key) ?? 0) + Number(p.amount));
  }

  return allCategories.map((cat) => {
    const catTargets = allTargets.filter((t) => t.categoryId === cat.id);
    let totalTarget = 0;
    let totalCollected = 0;
    let totalRemaining = 0;
    let totalOverpayment = 0;
    let paidCount = 0;
    let partialCount = 0;
    let unpaidCount = 0;

    for (const t of catTargets) {
      const targetAmt = Number(t.targetAmount);
      const paidAmt = paidByPair.get(pairKey(t.personId, cat.id)) ?? 0;
      const metrics = computeStatusMetrics(targetAmt, paidAmt);
      totalTarget += targetAmt;
      totalCollected += paidAmt;
      totalRemaining += metrics.remaining;
      totalOverpayment += metrics.overpayment;

      if (metrics.status === 'LUNAS') paidCount += 1;
      else if (metrics.status === 'BELUM_LUNAS') partialCount += 1;
      else unpaidCount += 1;
    }

    const progress =
      totalTarget > 0
        ? Math.round((totalCollected / totalTarget) * 1000) / 10
        : totalCollected > 0
          ? 100
          : 0;

    return {
      id: cat.id,
      name: cat.name,
      description: cat.description,
      startDate: cat.startDate,
      endDate: cat.endDate ?? null,
      status: cat.status === 'inactive' ? 'inactive' : 'active',
      participantCount: catTargets.length,
      enrolledPersonIds: catTargets.map((t) => t.personId),
      paidCount,
      partialCount,
      unpaidCount,
      totalTarget,
      totalCollected,
      totalRemaining,
      totalOverpayment,
      progress,
      createdAt: cat.createdAt,
      updatedAt: cat.updatedAt,
    };
  });
}

function hydratePayments(
  rows: StoredPayment[],
  peopleMap: Map<number, string>,
  categoryMap: Map<number, string>,
): PaymentRecord[] {
  return rows.map((p) => ({
    id: p.id,
    personId: p.personId,
    personName: peopleMap.get(p.personId) ?? 'Peserta Dihapus',
    categoryId: p.categoryId,
    categoryName: categoryMap.get(p.categoryId) ?? 'Kategori Dihapus',
    amount: Number(p.amount),
    paymentDate: p.paymentDate,
    paymentMethod:
      p.paymentMethod === 'Transfer' || p.paymentMethod === 'Lainnya'
        ? p.paymentMethod
        : 'Tunai',
    description: p.description,
    isOverpayment: Boolean(p.isOverpayment),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  }));
}

// --- Settings ---
export function getSettings(): AppSettings {
  return readDb().settings;
}

export function updateSettings(organizationName: string): AppSettings {
  const clean = organizationName.trim();
  if (!clean) {
    throw new LocalDataError('Nama grup atau organisasi wajib diisi.');
  }
  const db = readDb();
  const updated: AppSettings = {
    organizationName: clean.slice(0, 80),
    updatedAt: new Date().toISOString(),
  };
  db.settings = updated;
  writeDb(db);
  return updated;
}

// --- Storage Usage Stats ---
export function getLocalDataCounts() {
  const db = readDb();
  return {
    peopleCount: db.people.length,
    categoriesCount: db.categories.length,
    targetsCount: db.targets.length,
    paymentsCount: db.payments.length,
  };
}

// --- Dashboard ---
export function getDashboard(categoryId: number | null): DashboardResponse {
  const db = readDb();
  const allPeople = sortedPeople(db.people);
  const allCategories = sortedCategories(db.categories);
  const allPayments = sortedPayments(db.payments);
  const allTargets = db.targets;

  const peopleMap = new Map(allPeople.map((p) => [p.id, p.name]));
  const categoryMap = new Map(allCategories.map((c) => [c.id, c.name]));
  const categorySummaries = buildCategorySummaries(
    allCategories,
    allTargets,
    allPayments,
  );
  const activeCategoriesCount = categorySummaries.filter(
    (c) => c.status === 'active',
  ).length;

  const paidByPair = new Map<string, number>();
  for (const p of allPayments) {
    const key = pairKey(p.personId, p.categoryId);
    paidByPair.set(key, (paidByPair.get(key) ?? 0) + Number(p.amount));
  }

  if (categoryId !== null) {
    const targetCat = categorySummaries.find((c) => c.id === categoryId);
    if (!targetCat) {
      return getDashboard(null);
    }
    const recent = hydratePayments(
      allPayments.filter((p) => p.categoryId === categoryId).slice(0, 6),
      peopleMap,
      categoryMap,
    );
    return {
      selectedCategoryId: categoryId,
      summary: {
        totalTarget: targetCat.totalTarget,
        totalCollected: targetCat.totalCollected,
        totalRemaining: targetCat.totalRemaining,
        totalOverpayment: targetCat.totalOverpayment,
        totalPeople: targetCat.participantCount,
        paidCount: targetCat.paidCount,
        partialCount: targetCat.partialCount,
        unpaidCount: targetCat.unpaidCount,
        activeCategoriesCount,
        progress: targetCat.progress,
      },
      categories: categorySummaries,
      recentPayments: recent,
    };
  }

  // Per (person, category) aggregation so one category's overpayment never offsets another's shortfall.
  let totalTarget = 0;
  let totalCollected = 0;
  let totalRemaining = 0;
  let totalOverpayment = 0;
  const personTargetSum = new Map<number, number>();
  const personPaidSum = new Map<number, number>();

  for (const t of allTargets) {
    const targetAmt = Number(t.targetAmount);
    const paidAmt = paidByPair.get(pairKey(t.personId, t.categoryId)) ?? 0;
    const metrics = computeStatusMetrics(targetAmt, paidAmt);
    totalTarget += targetAmt;
    totalCollected += paidAmt;
    totalRemaining += metrics.remaining;
    totalOverpayment += metrics.overpayment;

    personTargetSum.set(
      t.personId,
      (personTargetSum.get(t.personId) ?? 0) + targetAmt,
    );
    personPaidSum.set(
      t.personId,
      (personPaidSum.get(t.personId) ?? 0) + paidAmt,
    );
  }

  let paidCount = 0;
  let partialCount = 0;
  let unpaidCount = 0;

  for (const person of allPeople) {
    const pTarget = personTargetSum.get(person.id) ?? 0;
    const pPaid = personPaidSum.get(person.id) ?? 0;
    const metrics = computeStatusMetrics(pTarget, pPaid);
    if (metrics.status === 'LUNAS' && pTarget > 0) paidCount += 1;
    else if (metrics.status === 'BELUM_LUNAS') partialCount += 1;
    else unpaidCount += 1;
  }

  const progress =
    totalTarget > 0
      ? Math.round((totalCollected / totalTarget) * 1000) / 10
      : totalCollected > 0
        ? 100
        : 0;

  return {
    selectedCategoryId: null,
    summary: {
      totalTarget,
      totalCollected,
      totalRemaining,
      totalOverpayment,
      totalPeople: allPeople.length,
      paidCount,
      partialCount,
      unpaidCount,
      activeCategoriesCount,
      progress,
    },
    categories: categorySummaries,
    recentPayments: hydratePayments(
      allPayments.slice(0, 6),
      peopleMap,
      categoryMap,
    ),
  };
}

// --- People ---
export function listPeople(): PersonSummary[] {
  const db = readDb();
  const allPeople = sortedPeople(db.people);
  const paidByPair = new Map<string, number>();
  for (const p of db.payments) {
    const key = pairKey(p.personId, p.categoryId);
    paidByPair.set(key, (paidByPair.get(key) ?? 0) + Number(p.amount));
  }

  return allPeople.map((person) => {
    const personTargets = db.targets.filter((t) => t.personId === person.id);
    let totalTarget = 0;
    let totalPaid = 0;
    let remaining = 0;
    let overpayment = 0;

    for (const t of personTargets) {
      const tAmt = Number(t.targetAmount);
      const pAmt = paidByPair.get(pairKey(person.id, t.categoryId)) ?? 0;
      const m = computeStatusMetrics(tAmt, pAmt);
      totalTarget += tAmt;
      totalPaid += pAmt;
      remaining += m.remaining;
      overpayment += m.overpayment;
    }

    const overall = computeStatusMetrics(totalTarget, totalPaid);
    const status: PaymentStatus =
      personTargets.length === 0 ? 'BELUM_BAYAR' : overall.status;

    return {
      id: person.id,
      name: person.name,
      phone: person.phone,
      notes: person.notes,
      categoryCount: personTargets.length,
      totalTarget,
      totalPaid,
      remaining,
      overpayment,
      progress: personTargets.length === 0 ? 0 : overall.progress,
      status,
      createdAt: person.createdAt,
      updatedAt: person.updatedAt,
    };
  });
}

export function createPerson(input: {
  name: string;
  phone?: string;
  notes?: string;
}): StoredPerson {
  const name = input.name.trim();
  if (!name) throw new LocalDataError('Nama peserta wajib diisi.');
  const db = readDb();
  const now = new Date().toISOString();
  const created: StoredPerson = {
    id: db.nextIds.people++,
    name: name.slice(0, 120),
    phone: (input.phone ?? '').trim().slice(0, 40),
    notes: (input.notes ?? '').trim().slice(0, 500),
    createdAt: now,
    updatedAt: now,
  };
  db.people.push(created);
  writeDb(db);
  return created;
}

export function updatePerson(
  id: number,
  input: { name: string; phone?: string; notes?: string },
): StoredPerson {
  const name = input.name.trim();
  if (!name) throw new LocalDataError('Nama peserta wajib diisi.');
  const db = readDb();
  const target = db.people.find((p) => p.id === id);
  if (!target) throw new LocalDataError('Peserta tidak ditemukan.');

  target.name = name.slice(0, 120);
  target.phone = (input.phone ?? '').trim().slice(0, 40);
  target.notes = (input.notes ?? '').trim().slice(0, 500);
  target.updatedAt = new Date().toISOString();
  writeDb(db);
  return target;
}

export function deletePerson(id: number): void {
  const db = readDb();
  const idx = db.people.findIndex((p) => p.id === id);
  if (idx === -1) throw new LocalDataError('Peserta tidak ditemukan.');

  const removedTargetIds = new Set(
    db.targets.filter((t) => t.personId === id).map((t) => t.id),
  );
  db.people.splice(idx, 1);
  db.targets = db.targets.filter((t) => t.personId !== id);
  db.targetHistory = db.targetHistory.filter(
    (h) => !removedTargetIds.has(h.participantTargetId),
  );
  db.payments = db.payments.filter((p) => p.personId !== id);
  writeDb(db);
}

export function getPersonDetail(personId: number): PersonDetailResponse {
  const db = readDb();
  const person = db.people.find((p) => p.id === personId);
  if (!person) throw new LocalDataError('Peserta tidak ditemukan.');

  const catMap = new Map(db.categories.map((c) => [c.id, c]));
  const peopleNameMap = new Map([[person.id, person.name]]);
  const catNameMap = new Map(db.categories.map((c) => [c.id, c.name]));

  const personTargets = db.targets
    .filter((t) => t.personId === personId)
    .sort((a, b) => a.id - b.id);
  const personPayments = sortedPayments(
    db.payments.filter((p) => p.personId === personId),
  );

  let totalTarget = 0;
  let totalPaid = 0;
  let totalRemaining = 0;
  let totalOverpayment = 0;

  const categories: PersonCategoryBreakdown[] = personTargets.map((t) => {
    const cat = catMap.get(t.categoryId);
    const catPayments = personPayments.filter(
      (p) => p.categoryId === t.categoryId,
    );
    const paidAmt = catPayments.reduce((sum, p) => sum + Number(p.amount), 0);
    const targetAmt = Number(t.targetAmount);
    const metrics = computeStatusMetrics(targetAmt, paidAmt);

    totalTarget += targetAmt;
    totalPaid += paidAmt;
    totalRemaining += metrics.remaining;
    totalOverpayment += metrics.overpayment;

    const historyEntries: TargetHistoryEntry[] = db.targetHistory
      .filter((h) => h.participantTargetId === t.id)
      .sort((a, b) => {
        if (a.changedAt !== b.changedAt) {
          return b.changedAt.localeCompare(a.changedAt);
        }
        return b.id - a.id;
      })
      .map((h) => ({
        id: h.id,
        participantTargetId: h.participantTargetId,
        oldTarget: Number(h.oldTarget),
        newTarget: Number(h.newTarget),
        changeNote: h.changeNote,
        changedAt: h.changedAt,
      }));

    return {
      targetId: t.id,
      categoryId: t.categoryId,
      categoryName: cat?.name ?? 'Kategori',
      categoryStatus: cat?.status === 'inactive' ? 'inactive' : 'active',
      targetAmount: targetAmt,
      totalPaid: paidAmt,
      remaining: metrics.remaining,
      overpayment: metrics.overpayment,
      progress: metrics.progress,
      status: metrics.status,
      payments: hydratePayments(catPayments, peopleNameMap, catNameMap),
      targetHistory: historyEntries,
    };
  });

  const overall = computeStatusMetrics(totalTarget, totalPaid);
  return {
    person: {
      id: person.id,
      name: person.name,
      phone: person.phone,
      notes: person.notes,
      createdAt: person.createdAt,
      updatedAt: person.updatedAt,
    },
    totals: {
      totalTarget,
      totalPaid,
      remaining: totalRemaining,
      overpayment: totalOverpayment,
      progress: personTargets.length === 0 ? 0 : overall.progress,
      status: personTargets.length === 0 ? 'BELUM_BAYAR' : overall.status,
    },
    categories,
  };
}

// --- Categories ---
export function listCategories(): CategorySummary[] {
  const db = readDb();
  return buildCategorySummaries(
    sortedCategories(db.categories),
    db.targets,
    db.payments,
  );
}

export function createCategory(input: {
  name: string;
  description?: string;
  startDate: string;
  endDate?: string | null;
  status: CategoryStatus;
}): StoredCategory {
  const name = input.name.trim();
  if (!name) throw new LocalDataError('Nama kategori wajib diisi.');
  if (!isoDateRegex.test(input.startDate)) {
    throw new LocalDataError('Tanggal mulai tidak valid.');
  }
  if (input.endDate && input.endDate < input.startDate) {
    throw new LocalDataError(
      'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.',
    );
  }
  const db = readDb();
  const now = new Date().toISOString();
  const created: StoredCategory = {
    id: db.nextIds.categories++,
    name: name.slice(0, 120),
    description: (input.description ?? '').trim().slice(0, 1000),
    startDate: input.startDate,
    endDate: input.endDate ? input.endDate : null,
    status: input.status === 'inactive' ? 'inactive' : 'active',
    createdAt: now,
    updatedAt: now,
  };
  db.categories.push(created);
  writeDb(db);
  return created;
}

export function updateCategory(
  id: number,
  input: {
    name: string;
    description?: string;
    startDate: string;
    endDate?: string | null;
    status: CategoryStatus;
  },
): StoredCategory {
  const name = input.name.trim();
  if (!name) throw new LocalDataError('Nama kategori wajib diisi.');
  if (!isoDateRegex.test(input.startDate)) {
    throw new LocalDataError('Tanggal mulai tidak valid.');
  }
  if (input.endDate && input.endDate < input.startDate) {
    throw new LocalDataError(
      'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.',
    );
  }
  const db = readDb();
  const cat = db.categories.find((c) => c.id === id);
  if (!cat) throw new LocalDataError('Kategori tidak ditemukan.');

  cat.name = name.slice(0, 120);
  cat.description = (input.description ?? '').trim().slice(0, 1000);
  cat.startDate = input.startDate;
  cat.endDate = input.endDate ? input.endDate : null;
  cat.status = input.status === 'inactive' ? 'inactive' : 'active';
  cat.updatedAt = new Date().toISOString();
  writeDb(db);
  return cat;
}

export function deleteCategory(id: number): void {
  const db = readDb();
  const idx = db.categories.findIndex((c) => c.id === id);
  if (idx === -1) throw new LocalDataError('Kategori tidak ditemukan.');

  const removedTargetIds = new Set(
    db.targets.filter((t) => t.categoryId === id).map((t) => t.id),
  );
  db.categories.splice(idx, 1);
  db.targets = db.targets.filter((t) => t.categoryId !== id);
  db.targetHistory = db.targetHistory.filter(
    (h) => !removedTargetIds.has(h.participantTargetId),
  );
  db.payments = db.payments.filter((p) => p.categoryId !== id);
  writeDb(db);
}

export function getCategoryDetail(categoryId: number): CategoryDetailResponse {
  const db = readDb();
  const cat = db.categories.find((c) => c.id === categoryId);
  if (!cat) throw new LocalDataError('Kategori tidak ditemukan.');

  const allPayments = sortedPayments(db.payments);
  const [summary] = buildCategorySummaries([cat], db.targets, allPayments);
  const peopleMap = new Map(db.people.map((p) => [p.id, p]));
  const peopleNameMap = new Map(db.people.map((p) => [p.id, p.name]));
  const categoryNameMap = new Map([[cat.id, cat.name]]);

  const catTargets = db.targets.filter((t) => t.categoryId === categoryId);
  const catPayments = allPayments.filter((p) => p.categoryId === categoryId);

  const participants: CategoryParticipantRow[] = catTargets
    .map((t) => {
      const person = peopleMap.get(t.personId);
      if (!person) return null;
      const pPayments = catPayments.filter((p) => p.personId === t.personId);
      const totalPaid = pPayments.reduce((sum, p) => sum + Number(p.amount), 0);
      const targetAmount = Number(t.targetAmount);
      const metrics = computeStatusMetrics(targetAmount, totalPaid);
      const lastPaymentDate =
        pPayments.length > 0 ? pPayments[0].paymentDate : null;

      return {
        targetId: t.id,
        personId: person.id,
        name: person.name,
        phone: person.phone,
        notes: person.notes,
        targetAmount,
        totalPaid,
        remaining: metrics.remaining,
        overpayment: metrics.overpayment,
        progress: metrics.progress,
        status: metrics.status,
        paymentCount: pPayments.length,
        lastPaymentDate,
      };
    })
    .filter((row): row is CategoryParticipantRow => row !== null)
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));

  return {
    category: summary,
    participants,
    payments: hydratePayments(catPayments, peopleNameMap, categoryNameMap),
  };
}

// --- Targets & Direct Add Person to Category ---
export function createOrAssignTarget(input: {
  personId: number;
  categoryId: number;
  targetAmount: number;
  changeNote?: string;
}): StoredTarget {
  if (!Number.isFinite(input.targetAmount) || input.targetAmount <= 0) {
    throw new LocalDataError('Nominal target harus lebih besar dari Rp0.');
  }
  const db = readDb();
  if (!db.people.some((p) => p.id === input.personId)) {
    throw new LocalDataError('Peserta tidak ditemukan.');
  }
  if (!db.categories.some((c) => c.id === input.categoryId)) {
    throw new LocalDataError('Kategori tidak ditemukan.');
  }
  if (
    db.targets.some(
      (t) => t.personId === input.personId && t.categoryId === input.categoryId,
    )
  ) {
    throw new LocalDataError(
      'Peserta sudah terdaftar di kategori ini. Gunakan ubah target untuk memperbarui nominal.',
    );
  }

  const now = new Date().toISOString();
  const createdTarget: StoredTarget = {
    id: db.nextIds.targets++,
    personId: input.personId,
    categoryId: input.categoryId,
    targetAmount: Math.round(input.targetAmount),
    createdAt: now,
    updatedAt: now,
  };
  db.targets.push(createdTarget);
  db.targetHistory.push({
    id: db.nextIds.targetHistory++,
    participantTargetId: createdTarget.id,
    oldTarget: 0,
    newTarget: createdTarget.targetAmount,
    changeNote: (input.changeNote ?? '').trim().slice(0, 300) || 'Target awal ditetapkan',
    changedAt: now,
  });
  writeDb(db);
  return createdTarget;
}

export function createPersonInCategory(
  categoryId: number,
  input: {
    name: string;
    phone?: string;
    notes?: string;
    targetAmount: number;
    changeNote?: string;
  },
): { person: StoredPerson; target: StoredTarget } {
  const name = input.name.trim();
  if (!name) throw new LocalDataError('Nama peserta wajib diisi.');
  if (!Number.isFinite(input.targetAmount) || input.targetAmount <= 0) {
    throw new LocalDataError('Nominal target harus lebih besar dari Rp0.');
  }

  const db = readDb();
  if (!db.categories.some((c) => c.id === categoryId)) {
    throw new LocalDataError('Kategori tidak ditemukan.');
  }

  const now = new Date().toISOString();
  const person: StoredPerson = {
    id: db.nextIds.people++,
    name: name.slice(0, 120),
    phone: (input.phone ?? '').trim().slice(0, 40),
    notes: (input.notes ?? '').trim().slice(0, 500),
    createdAt: now,
    updatedAt: now,
  };
  const target: StoredTarget = {
    id: db.nextIds.targets++,
    personId: person.id,
    categoryId,
    targetAmount: Math.round(input.targetAmount),
    createdAt: now,
    updatedAt: now,
  };
  db.people.push(person);
  db.targets.push(target);
  db.targetHistory.push({
    id: db.nextIds.targetHistory++,
    participantTargetId: target.id,
    oldTarget: 0,
    newTarget: target.targetAmount,
    changeNote: (input.changeNote ?? '').trim().slice(0, 300) || 'Target awal ditetapkan',
    changedAt: now,
  });
  writeDb(db);
  return { person, target };
}

export function updateTargetAmount(
  targetId: number,
  input: { targetAmount: number; changeNote: string },
): StoredTarget {
  if (!Number.isFinite(input.targetAmount) || input.targetAmount <= 0) {
    throw new LocalDataError('Nominal target harus lebih besar dari Rp0.');
  }
  const note = input.changeNote.trim();
  if (note.length < 2) {
    throw new LocalDataError('Catatan perubahan target wajib diisi.');
  }

  const db = readDb();
  const existing = db.targets.find((t) => t.id === targetId);
  if (!existing) {
    throw new LocalDataError('Data target peserta tidak ditemukan.');
  }
  const newAmount = Math.round(input.targetAmount);
  if (existing.targetAmount === newAmount) {
    throw new LocalDataError('Nominal target baru sama dengan target sebelumnya.');
  }

  // Updating target never modifies or deletes existing payments.
  const oldAmount = existing.targetAmount;
  const now = new Date().toISOString();
  existing.targetAmount = newAmount;
  existing.updatedAt = now;

  db.targetHistory.push({
    id: db.nextIds.targetHistory++,
    participantTargetId: targetId,
    oldTarget: oldAmount,
    newTarget: newAmount,
    changeNote: note.slice(0, 300),
    changedAt: now,
  });
  writeDb(db);
  return existing;
}

export function removeParticipantTarget(
  targetId: number,
  deleteRelatedPayments: boolean,
): void {
  const db = readDb();
  const idx = db.targets.findIndex((t) => t.id === targetId);
  if (idx === -1) {
    throw new LocalDataError('Data target peserta tidak ditemukan.');
  }
  const existing = db.targets[idx];
  const existingPayments = db.payments.filter(
    (p) =>
      p.personId === existing.personId && p.categoryId === existing.categoryId,
  );

  if (existingPayments.length > 0 && !deleteRelatedPayments) {
    throw new LocalDataError(
      `Peserta ini memiliki ${existingPayments.length} transaksi pembayaran di kategori ini. Konfirmasi penghapusan termasuk riwayat pembayaran jika ingin melanjutkan.`,
      'HAS_PAYMENTS',
      { paymentCount: existingPayments.length },
    );
  }

  if (existingPayments.length > 0 && deleteRelatedPayments) {
    db.payments = db.payments.filter(
      (p) =>
        !(
          p.personId === existing.personId &&
          p.categoryId === existing.categoryId
        ),
    );
  }

  db.targets.splice(idx, 1);
  db.targetHistory = db.targetHistory.filter(
    (h) => h.participantTargetId !== targetId,
  );
  writeDb(db);
}

export function getTargetHistory(targetId: number): TargetHistoryEntry[] {
  const db = readDb();
  return db.targetHistory
    .filter((h) => h.participantTargetId === targetId)
    .sort((a, b) => {
      if (a.changedAt !== b.changedAt) {
        return b.changedAt.localeCompare(a.changedAt);
      }
      return b.id - a.id;
    })
    .map((h) => ({
      id: h.id,
      participantTargetId: h.participantTargetId,
      oldTarget: Number(h.oldTarget),
      newTarget: Number(h.newTarget),
      changeNote: h.changeNote,
      changedAt: h.changedAt,
    }));
}

// --- Payments ---
export function listPayments(filters: {
  search?: string;
  categoryId?: number | null;
  sort?: 'newest' | 'oldest';
}): PaymentRecord[] {
  const db = readDb();
  const peopleMap = new Map(db.people.map((p) => [p.id, p.name]));
  const categoryMap = new Map(db.categories.map((c) => [c.id, c.name]));

  let result = hydratePayments(db.payments, peopleMap, categoryMap);

  if (filters.categoryId !== null && filters.categoryId !== undefined) {
    result = result.filter((p) => p.categoryId === filters.categoryId);
  }

  if (filters.search && filters.search.trim()) {
    const q = filters.search.trim().toLowerCase();
    result = result.filter(
      (p) =>
        p.personName.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q),
    );
  }

  if (filters.sort === 'oldest') {
    result.sort((a, b) => {
      if (a.paymentDate !== b.paymentDate) {
        return a.paymentDate.localeCompare(b.paymentDate);
      }
      return a.id - b.id;
    });
  } else {
    result.sort((a, b) => {
      if (a.paymentDate !== b.paymentDate) {
        return b.paymentDate.localeCompare(a.paymentDate);
      }
      return b.id - a.id;
    });
  }

  return result;
}

export function createPayment(input: {
  personId: number;
  categoryId: number;
  amount: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  description?: string;
  confirmOverpayment?: boolean;
}): StoredPayment {
  const amount = Math.round(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new LocalDataError('Nominal pembayaran harus lebih besar dari Rp0.');
  }
  if (!isoDateRegex.test(input.paymentDate)) {
    throw new LocalDataError('Tanggal pembayaran tidak valid.');
  }

  const db = readDb();
  const target = db.targets.find(
    (t) => t.personId === input.personId && t.categoryId === input.categoryId,
  );
  if (!target) {
    throw new LocalDataError(
      'Peserta belum terdaftar dengan target pada kategori ini. Tambahkan peserta dan atur target terlebih dahulu.',
    );
  }

  const currentPaid = db.payments
    .filter(
      (p) => p.personId === input.personId && p.categoryId === input.categoryId,
    )
    .reduce((s, r) => s + Number(r.amount), 0);
  const targetAmount = Number(target.targetAmount);
  const newTotal = currentPaid + amount;
  const isOver = newTotal > targetAmount;

  if (isOver && !input.confirmOverpayment) {
    throw new LocalDataError(
      'Nominal pembayaran melebihi sisa target peserta.',
      'OVERPAYMENT_CONFIRMATION_REQUIRED',
      {
        currentPaid,
        targetAmount,
        remaining: Math.max(0, targetAmount - currentPaid),
        newTotal,
        overpaymentAmount: newTotal - targetAmount,
      },
    );
  }

  const now = new Date().toISOString();
  const created: StoredPayment = {
    id: db.nextIds.payments++,
    personId: input.personId,
    categoryId: input.categoryId,
    amount,
    paymentDate: input.paymentDate,
    paymentMethod: input.paymentMethod,
    description: (input.description ?? '').trim().slice(0, 300),
    isOverpayment: isOver,
    createdAt: now,
    updatedAt: now,
  };
  db.payments.push(created);
  writeDb(db);
  return created;
}

export function updatePayment(
  id: number,
  input: {
    amount: number;
    paymentDate: string;
    paymentMethod: PaymentMethod;
    description?: string;
    confirmOverpayment?: boolean;
  },
): StoredPayment {
  const amount = Math.round(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new LocalDataError('Nominal pembayaran harus lebih besar dari Rp0.');
  }
  if (!isoDateRegex.test(input.paymentDate)) {
    throw new LocalDataError('Tanggal pembayaran tidak valid.');
  }

  const db = readDb();
  const existing = db.payments.find((p) => p.id === id);
  if (!existing) {
    throw new LocalDataError('Transaksi pembayaran tidak ditemukan.');
  }

  const target = db.targets.find(
    (t) =>
      t.personId === existing.personId && t.categoryId === existing.categoryId,
  );
  const otherPaid = db.payments
    .filter(
      (p) =>
        p.personId === existing.personId &&
        p.categoryId === existing.categoryId &&
        p.id !== id,
    )
    .reduce((s, r) => s + Number(r.amount), 0);

  const targetAmount = target ? Number(target.targetAmount) : 0;
  const newTotal = otherPaid + amount;
  const isOver = target ? newTotal > targetAmount : false;

  if (target && isOver && !input.confirmOverpayment) {
    throw new LocalDataError(
      'Perubahan nominal membuat total pembayaran melebihi target peserta.',
      'OVERPAYMENT_CONFIRMATION_REQUIRED',
      {
        currentPaid: otherPaid,
        targetAmount,
        remaining: Math.max(0, targetAmount - otherPaid),
        newTotal,
        overpaymentAmount: newTotal - targetAmount,
      },
    );
  }

  existing.amount = amount;
  existing.paymentDate = input.paymentDate;
  existing.paymentMethod = input.paymentMethod;
  existing.description = (input.description ?? '').trim().slice(0, 300);
  existing.isOverpayment = isOver;
  existing.updatedAt = new Date().toISOString();
  writeDb(db);
  return existing;
}

export function deletePayment(id: number): void {
  const db = readDb();
  const idx = db.payments.findIndex((p) => p.id === id);
  if (idx === -1) {
    throw new LocalDataError('Transaksi pembayaran tidak ditemukan.');
  }
  db.payments.splice(idx, 1);
  writeDb(db);
}

// --- Reports ---
export function getCategoryReport(categoryId: number): ReportCategoryResponse {
  const settings = getSettings();
  const detail = getCategoryDetail(categoryId);
  return {
    mode: 'category',
    organizationName: settings.organizationName,
    category: detail.category,
    paidParticipants: detail.participants.filter((p) => p.status === 'LUNAS'),
    partialParticipants: detail.participants.filter(
      (p) => p.status === 'BELUM_LUNAS',
    ),
    unpaidParticipants: detail.participants.filter(
      (p) => p.status === 'BELUM_BAYAR',
    ),
    payments: detail.payments,
  };
}

export function getPersonReport(personId: number): ReportPersonResponse {
  const settings = getSettings();
  const detail = getPersonDetail(personId);
  const allPersonPayments = detail.categories
    .flatMap((c) => c.payments)
    .sort((a, b) => {
      if (a.paymentDate !== b.paymentDate) {
        return b.paymentDate.localeCompare(a.paymentDate);
      }
      return b.id - a.id;
    });

  return {
    mode: 'person',
    organizationName: settings.organizationName,
    person: detail.person,
    totals: detail.totals,
    categories: detail.categories,
    payments: allPersonPayments,
  };
}

// --- Backup, Restore & Reset ---
export function exportBackupJson(): string {
  const db = readDb();
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: db.settings,
      people: db.people,
      categories: db.categories,
      targets: db.targets,
      targetHistory: db.targetHistory,
      payments: db.payments,
    },
    null,
    2,
  );
}

export function parseAndValidateBackupJson(rawText: string): BackupSummary {
  if (rawText.length > MAX_BACKUP_BYTES) {
    throw new LocalDataError('Ukuran file cadangan terlalu besar (maksimal 10 MB).');
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    throw new LocalDataError('Format file cadangan tidak valid (bukan JSON yang benar).');
  }

  const checked = backupSchema.safeParse(parsedJson);
  if (!checked.success) {
    throw new LocalDataError(
      'Struktur file cadangan tidak sesuai format aplikasi. Pastikan memilih file cadangan asli.',
    );
  }

  const payload = checked.data;
  const peopleIds = new Set(payload.people.map((p) => p.id));
  const categoryIds = new Set(payload.categories.map((c) => c.id));

  // Filter out any orphaned references safely so restored state is always consistent.
  const validTargets = payload.targets.filter(
    (t) => peopleIds.has(t.personId) && categoryIds.has(t.categoryId),
  );
  const validTargetIds = new Set(validTargets.map((t) => t.id));
  const validTargetHistory = payload.targetHistory.filter((h) =>
    validTargetIds.has(h.participantTargetId),
  );
  const validPayments = payload.payments.filter(
    (p) => peopleIds.has(p.personId) && categoryIds.has(p.categoryId),
  );

  // Deduplicate targets per (personId, categoryId) keeping the first occurrence.
  const seenPairs = new Set<string>();
  const uniqueTargets: StoredTarget[] = [];
  for (const t of validTargets) {
    const key = pairKey(t.personId, t.categoryId);
    if (seenPairs.has(key)) continue;
    seenPairs.add(key);
    uniqueTargets.push({
      id: t.id,
      personId: t.personId,
      categoryId: t.categoryId,
      targetAmount: Math.round(t.targetAmount),
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
    });
  }

  const uniqueTargetIds = new Set(uniqueTargets.map((t) => t.id));
  const finalHistory: StoredTargetHistory[] = validTargetHistory
    .filter((h) => uniqueTargetIds.has(h.participantTargetId))
    .map((h) => ({
      id: h.id,
      participantTargetId: h.participantTargetId,
      oldTarget: Math.round(h.oldTarget),
      newTarget: Math.round(h.newTarget),
      changeNote: h.changeNote,
      changedAt: h.changedAt,
    }));

  const normalizedPeople: StoredPerson[] = payload.people.map((p) => ({
    id: p.id,
    name: p.name,
    phone: p.phone,
    notes: p.notes,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  }));

  const normalizedCategories: StoredCategory[] = payload.categories.map((c) => ({
    id: c.id,
    name: c.name,
    description: c.description,
    startDate: c.startDate,
    endDate: c.endDate ?? null,
    status: c.status,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  }));

  const normalizedPayments: StoredPayment[] = validPayments.map((p) => ({
    id: p.id,
    personId: p.personId,
    categoryId: p.categoryId,
    amount: Math.round(p.amount),
    paymentDate: p.paymentDate,
    paymentMethod: p.paymentMethod,
    description: p.description,
    isOverpayment: p.isOverpayment,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  }));

  const db: StoredDatabase = {
    version: 1,
    nextIds: {
      people: nextIdFromRows(normalizedPeople),
      categories: nextIdFromRows(normalizedCategories),
      targets: nextIdFromRows(uniqueTargets),
      targetHistory: nextIdFromRows(finalHistory),
      payments: nextIdFromRows(normalizedPayments),
    },
    settings: {
      organizationName: payload.settings.organizationName,
      updatedAt: payload.settings.updatedAt,
    },
    people: normalizedPeople,
    categories: normalizedCategories,
    targets: uniqueTargets,
    targetHistory: finalHistory,
    payments: normalizedPayments,
  };

  return {
    exportedAt: payload.exportedAt ?? new Date().toISOString(),
    organizationName: db.settings.organizationName,
    peopleCount: db.people.length,
    categoriesCount: db.categories.length,
    targetsCount: db.targets.length,
    paymentsCount: db.payments.length,
    data: db,
  };
}

export function restoreBackupData(summary: BackupSummary): AppSettings {
  writeDb(summary.data);
  return summary.data.settings;
}

export function resetAllLocalData(): AppSettings {
  const empty = createEmptyDb();
  writeDb(empty);
  return empty.settings;
}
