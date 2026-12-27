import { and, asc, desc, eq, inArray, ne } from 'drizzle-orm';
import { db } from './index.ts';
import {
  appSettings,
  categories,
  participantTargets,
  payments,
  people,
  targetHistory,
} from './schema.ts';
import type {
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
} from '../types.ts';

export class ServiceError extends Error {
  status: number;
  code?: string;
  payload?: Record<string, unknown>;

  constructor(
    message: string,
    status: number,
    code?: string,
    payload?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ServiceError';
    this.status = status;
    this.code = code;
    this.payload = payload;
  }
}

export function computeStatusMetrics(targetAmount: number, totalPaid: number): {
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

function wrapDbError(context: string, error: unknown): never {
  if (error instanceof ServiceError) throw error;
  console.error(`Database error [${context}]:`, error);
  throw new Error('Terjadi gangguan pada database. Silakan coba lagi.', {
    cause: error,
  });
}

function pairKey(personId: number, categoryId: number): string {
  return `${personId}:${categoryId}`;
}

export async function getSettings() {
  try {
    const [row] = await db
      .select()
      .from(appSettings)
      .where(eq(appSettings.id, 1))
      .limit(1);
    if (!row) {
      return {
        organizationName: 'Catatan Kas',
        updatedAt: new Date().toISOString(),
      };
    }
    return {
      organizationName: row.organizationName,
      updatedAt: row.updatedAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('getSettings', error);
  }
}

export async function updateSettings(organizationName: string) {
  try {
    const clean = organizationName.trim() || 'Catatan Kas';
    const [row] = await db
      .insert(appSettings)
      .values({ id: 1, organizationName: clean, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: appSettings.id,
        set: { organizationName: clean, updatedAt: new Date() },
      })
      .returning();
    return {
      organizationName: row.organizationName,
      updatedAt: row.updatedAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('updateSettings', error);
  }
}

async function fetchRawData() {
  const [allPeople, allCategories, allTargets, allPayments] = await Promise.all([
    db.select().from(people).orderBy(asc(people.name), asc(people.id)),
    db.select().from(categories).orderBy(desc(categories.createdAt), desc(categories.id)),
    db.select().from(participantTargets),
    db
      .select({
        id: payments.id,
        personId: payments.personId,
        categoryId: payments.categoryId,
        amount: payments.amount,
        paymentDate: payments.paymentDate,
        paymentMethod: payments.paymentMethod,
        description: payments.description,
        isOverpayment: payments.isOverpayment,
        createdAt: payments.createdAt,
        updatedAt: payments.updatedAt,
      })
      .from(payments)
      .orderBy(desc(payments.paymentDate), desc(payments.id)),
  ]);

  return { allPeople, allCategories, allTargets, allPayments };
}

function buildCategorySummaries(
  allCategories: (typeof categories.$inferSelect)[],
  allTargets: (typeof participantTargets.$inferSelect)[],
  allPayments: (typeof payments.$inferSelect)[],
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
      status: (cat.status === 'inactive' ? 'inactive' : 'active') as CategoryStatus,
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
      createdAt: cat.createdAt.toISOString(),
      updatedAt: cat.updatedAt.toISOString(),
    };
  });
}

function hydratePayments(
  rows: (typeof payments.$inferSelect)[],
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
    paymentMethod: (
      p.paymentMethod === 'Transfer' || p.paymentMethod === 'Lainnya'
        ? p.paymentMethod
        : 'Tunai'
    ) as PaymentMethod,
    description: p.description,
    isOverpayment: p.isOverpayment,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  }));
}

export async function getDashboard(categoryId: number | null): Promise<DashboardResponse> {
  try {
    const { allPeople, allCategories, allTargets, allPayments } = await fetchRawData();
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
        throw new ServiceError('Kategori tidak ditemukan.', 404);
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

    // All categories combined: compute remaining/overpayment per (person, category) so
    // one category's overpayment never offsets another category's remaining shortfall.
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
      recentPayments: hydratePayments(allPayments.slice(0, 6), peopleMap, categoryMap),
    };
  } catch (error) {
    wrapDbError('getDashboard', error);
  }
}

export async function listPeople(): Promise<PersonSummary[]> {
  try {
    const { allPeople, allTargets, allPayments } = await fetchRawData();
    const paidByPair = new Map<string, number>();
    for (const p of allPayments) {
      const key = pairKey(p.personId, p.categoryId);
      paidByPair.set(key, (paidByPair.get(key) ?? 0) + Number(p.amount));
    }

    return allPeople.map((person) => {
      const personTargets = allTargets.filter((t) => t.personId === person.id);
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
        createdAt: person.createdAt.toISOString(),
        updatedAt: person.updatedAt.toISOString(),
      };
    });
  } catch (error) {
    wrapDbError('listPeople', error);
  }
}

export async function createPerson(input: {
  name: string;
  phone?: string;
  notes?: string;
}) {
  try {
    const [created] = await db
      .insert(people)
      .values({
        name: input.name.trim(),
        phone: (input.phone ?? '').trim(),
        notes: (input.notes ?? '').trim(),
      })
      .returning();
    return created;
  } catch (error) {
    wrapDbError('createPerson', error);
  }
}

export async function updatePerson(
  id: number,
  input: { name: string; phone?: string; notes?: string },
) {
  try {
    const [updated] = await db
      .update(people)
      .set({
        name: input.name.trim(),
        phone: (input.phone ?? '').trim(),
        notes: (input.notes ?? '').trim(),
        updatedAt: new Date(),
      })
      .where(eq(people.id, id))
      .returning();
    if (!updated) throw new ServiceError('Peserta tidak ditemukan.', 404);
    return updated;
  } catch (error) {
    wrapDbError('updatePerson', error);
  }
}

export async function deletePerson(id: number) {
  try {
    const [deleted] = await db
      .delete(people)
      .where(eq(people.id, id))
      .returning();
    if (!deleted) throw new ServiceError('Peserta tidak ditemukan.', 404);
    return deleted;
  } catch (error) {
    wrapDbError('deletePerson', error);
  }
}

export async function getPersonDetail(personId: number): Promise<PersonDetailResponse> {
  try {
    const [person] = await db
      .select()
      .from(people)
      .where(eq(people.id, personId))
      .limit(1);
    if (!person) throw new ServiceError('Peserta tidak ditemukan.', 404);

    const [allCats, personTargets, personPayments] = await Promise.all([
      db.select().from(categories),
      db
        .select()
        .from(participantTargets)
        .where(eq(participantTargets.personId, personId))
        .orderBy(asc(participantTargets.id)),
      db
        .select()
        .from(payments)
        .where(eq(payments.personId, personId))
        .orderBy(desc(payments.paymentDate), desc(payments.id)),
    ]);

    const catMap = new Map(allCats.map((c) => [c.id, c]));
    const peopleMap = new Map([[person.id, person.name]]);
    const catNameMap = new Map(allCats.map((c) => [c.id, c.name]));

    const targetIds = personTargets.map((t) => t.id);
    const allHistoryRows =
      targetIds.length > 0
        ? await db
            .select()
            .from(targetHistory)
            .where(inArray(targetHistory.participantTargetId, targetIds))
            .orderBy(desc(targetHistory.changedAt), desc(targetHistory.id))
        : [];

    let totalTarget = 0;
    let totalPaid = 0;
    let totalRemaining = 0;
    let totalOverpayment = 0;

    const breakdown: PersonCategoryBreakdown[] = personTargets.map((t) => {
      const cat = catMap.get(t.categoryId);
      const catPayments = personPayments.filter((p) => p.categoryId === t.categoryId);
      const paidAmt = catPayments.reduce((sum, p) => sum + Number(p.amount), 0);
      const targetAmt = Number(t.targetAmount);
      const metrics = computeStatusMetrics(targetAmt, paidAmt);

      totalTarget += targetAmt;
      totalPaid += paidAmt;
      totalRemaining += metrics.remaining;
      totalOverpayment += metrics.overpayment;

      const historyEntries = allHistoryRows
        .filter((h) => h.participantTargetId === t.id)
        .map((h) => ({
          id: h.id,
          participantTargetId: h.participantTargetId,
          oldTarget: Number(h.oldTarget),
          newTarget: Number(h.newTarget),
          changeNote: h.changeNote,
          changedAt: h.changedAt.toISOString(),
        }));

      return {
        targetId: t.id,
        categoryId: t.categoryId,
        categoryName: cat?.name ?? 'Kategori',
        categoryStatus: (cat?.status === 'inactive'
          ? 'inactive'
          : 'active') as CategoryStatus,
        targetAmount: targetAmt,
        totalPaid: paidAmt,
        remaining: metrics.remaining,
        overpayment: metrics.overpayment,
        progress: metrics.progress,
        status: metrics.status,
        payments: hydratePayments(catPayments, peopleMap, catNameMap),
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
        createdAt: person.createdAt.toISOString(),
        updatedAt: person.updatedAt.toISOString(),
      },
      totals: {
        totalTarget,
        totalPaid,
        remaining: totalRemaining,
        overpayment: totalOverpayment,
        progress: personTargets.length === 0 ? 0 : overall.progress,
        status: personTargets.length === 0 ? 'BELUM_BAYAR' : overall.status,
      },
      categories: breakdown,
    };
  } catch (error) {
    wrapDbError('getPersonDetail', error);
  }
}

export async function listCategories(): Promise<CategorySummary[]> {
  try {
    const { allCategories, allTargets, allPayments } = await fetchRawData();
    return buildCategorySummaries(allCategories, allTargets, allPayments);
  } catch (error) {
    wrapDbError('listCategories', error);
  }
}

export async function createCategory(input: {
  name: string;
  description?: string;
  startDate: string;
  endDate?: string | null;
  status: CategoryStatus;
}) {
  try {
    const [created] = await db
      .insert(categories)
      .values({
        name: input.name.trim(),
        description: (input.description ?? '').trim(),
        startDate: input.startDate,
        endDate: input.endDate ? input.endDate : null,
        status: input.status,
      })
      .returning();
    return created;
  } catch (error) {
    wrapDbError('createCategory', error);
  }
}

export async function updateCategory(
  id: number,
  input: {
    name: string;
    description?: string;
    startDate: string;
    endDate?: string | null;
    status: CategoryStatus;
  },
) {
  try {
    const [updated] = await db
      .update(categories)
      .set({
        name: input.name.trim(),
        description: (input.description ?? '').trim(),
        startDate: input.startDate,
        endDate: input.endDate ? input.endDate : null,
        status: input.status,
        updatedAt: new Date(),
      })
      .where(eq(categories.id, id))
      .returning();
    if (!updated) throw new ServiceError('Kategori tidak ditemukan.', 404);
    return updated;
  } catch (error) {
    wrapDbError('updateCategory', error);
  }
}

export async function deleteCategory(id: number) {
  try {
    const [deleted] = await db
      .delete(categories)
      .where(eq(categories.id, id))
      .returning();
    if (!deleted) throw new ServiceError('Kategori tidak ditemukan.', 404);
    return deleted;
  } catch (error) {
    wrapDbError('deleteCategory', error);
  }
}

export async function getCategoryDetail(
  categoryId: number,
): Promise<CategoryDetailResponse> {
  try {
    const { allPeople, allCategories, allTargets, allPayments } = await fetchRawData();
    const cat = allCategories.find((c) => c.id === categoryId);
    if (!cat) throw new ServiceError('Kategori tidak ditemukan.', 404);

    const [summary] = buildCategorySummaries([cat], allTargets, allPayments);
    const peopleMap = new Map(allPeople.map((p) => [p.id, p]));
    const peopleNameMap = new Map(allPeople.map((p) => [p.id, p.name]));
    const categoryNameMap = new Map([[cat.id, cat.name]]);

    const catTargets = allTargets.filter((t) => t.categoryId === categoryId);
    const catPayments = allPayments.filter((p) => p.categoryId === categoryId);

    const participantRows: CategoryParticipantRow[] = catTargets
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
      participants: participantRows,
      payments: hydratePayments(catPayments, peopleNameMap, categoryNameMap),
    };
  } catch (error) {
    wrapDbError('getCategoryDetail', error);
  }
}

export async function createOrAssignTarget(input: {
  personId: number;
  categoryId: number;
  targetAmount: number;
  changeNote?: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      const [existingPerson] = await tx
        .select()
        .from(people)
        .where(eq(people.id, input.personId))
        .limit(1);
      if (!existingPerson) {
        throw new ServiceError('Peserta tidak ditemukan.', 404);
      }
      const [existingCategory] = await tx
        .select()
        .from(categories)
        .where(eq(categories.id, input.categoryId))
        .limit(1);
      if (!existingCategory) {
        throw new ServiceError('Kategori tidak ditemukan.', 404);
      }

      const [existingTarget] = await tx
        .select()
        .from(participantTargets)
        .where(
          and(
            eq(participantTargets.personId, input.personId),
            eq(participantTargets.categoryId, input.categoryId),
          ),
        )
        .limit(1);

      if (existingTarget) {
        throw new ServiceError(
          'Peserta sudah terdaftar di kategori ini. Gunakan ubah target untuk memperbarui nominal.',
          409,
        );
      }

      const [inserted] = await tx
        .insert(participantTargets)
        .values({
          personId: input.personId,
          categoryId: input.categoryId,
          targetAmount: input.targetAmount,
        })
        .returning();

      await tx.insert(targetHistory).values({
        participantTargetId: inserted.id,
        oldTarget: 0,
        newTarget: input.targetAmount,
        changeNote: (input.changeNote ?? '').trim() || 'Target awal ditetapkan',
      });

      return inserted;
    });
  } catch (error) {
    wrapDbError('createOrAssignTarget', error);
  }
}

export async function createPersonInCategory(
  categoryId: number,
  input: {
    name: string;
    phone?: string;
    notes?: string;
    targetAmount: number;
    changeNote?: string;
  },
) {
  try {
    return await db.transaction(async (tx) => {
      const [existingCategory] = await tx
        .select()
        .from(categories)
        .where(eq(categories.id, categoryId))
        .limit(1);

      if (!existingCategory) {
        throw new ServiceError('Kategori tidak ditemukan.', 404);
      }

      const [createdPerson] = await tx
        .insert(people)
        .values({
          name: input.name.trim(),
          phone: (input.phone ?? '').trim(),
          notes: (input.notes ?? '').trim(),
        })
        .returning();

      const [createdTarget] = await tx
        .insert(participantTargets)
        .values({
          personId: createdPerson.id,
          categoryId,
          targetAmount: input.targetAmount,
        })
        .returning();

      await tx.insert(targetHistory).values({
        participantTargetId: createdTarget.id,
        oldTarget: 0,
        newTarget: input.targetAmount,
        changeNote: (input.changeNote ?? '').trim() || 'Target awal ditetapkan',
      });

      return {
        person: createdPerson,
        target: createdTarget,
      };
    });
  } catch (error) {
    wrapDbError('createPersonInCategory', error);
  }
}

export async function updateTargetAmount(
  targetId: number,
  input: { targetAmount: number; changeNote: string },
) {
  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(participantTargets)
        .where(eq(participantTargets.id, targetId))
        .limit(1);

      if (!existing) {
        throw new ServiceError('Data target peserta tidak ditemukan.', 404);
      }

      const oldAmount = Number(existing.targetAmount);
      if (oldAmount === input.targetAmount) {
        throw new ServiceError('Nominal target baru sama dengan target sebelumnya.', 400);
      }

      // Target update MUST NOT alter or delete existing payments.
      const [updated] = await tx
        .update(participantTargets)
        .set({
          targetAmount: input.targetAmount,
          updatedAt: new Date(),
        })
        .where(eq(participantTargets.id, targetId))
        .returning();

      await tx.insert(targetHistory).values({
        participantTargetId: targetId,
        oldTarget: oldAmount,
        newTarget: input.targetAmount,
        changeNote: input.changeNote.trim(),
      });

      return updated;
    });
  } catch (error) {
    wrapDbError('updateTargetAmount', error);
  }
}

export async function removeParticipantTarget(
  targetId: number,
  deleteRelatedPayments: boolean,
) {
  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(participantTargets)
        .where(eq(participantTargets.id, targetId))
        .limit(1);
      if (!existing) {
        throw new ServiceError('Data target peserta tidak ditemukan.', 404);
      }

      const existingPayments = await tx
        .select()
        .from(payments)
        .where(
          and(
            eq(payments.personId, existing.personId),
            eq(payments.categoryId, existing.categoryId),
          ),
        );

      if (existingPayments.length > 0 && !deleteRelatedPayments) {
        throw new ServiceError(
          `Peserta ini memiliki ${existingPayments.length} transaksi pembayaran di kategori ini. Konfirmasi penghapusan termasuk riwayat pembayaran jika ingin melanjutkan.`,
          409,
          'HAS_PAYMENTS',
          { paymentCount: existingPayments.length },
        );
      }

      if (existingPayments.length > 0 && deleteRelatedPayments) {
        await tx
          .delete(payments)
          .where(
            and(
              eq(payments.personId, existing.personId),
              eq(payments.categoryId, existing.categoryId),
            ),
          );
      }

      await tx
        .delete(participantTargets)
        .where(eq(participantTargets.id, targetId));

      return { removed: true };
    });
  } catch (error) {
    wrapDbError('removeParticipantTarget', error);
  }
}

export async function getTargetHistory(targetId: number) {
  try {
    const rows = await db
      .select()
      .from(targetHistory)
      .where(eq(targetHistory.participantTargetId, targetId))
      .orderBy(desc(targetHistory.changedAt), desc(targetHistory.id));
    return rows.map((h) => ({
      id: h.id,
      participantTargetId: h.participantTargetId,
      oldTarget: Number(h.oldTarget),
      newTarget: Number(h.newTarget),
      changeNote: h.changeNote,
      changedAt: h.changedAt.toISOString(),
    }));
  } catch (error) {
    wrapDbError('getTargetHistory', error);
  }
}

export async function listPayments(filters: {
  search?: string;
  categoryId?: number | null;
  sort?: 'newest' | 'oldest';
}): Promise<PaymentRecord[]> {
  try {
    const { allPeople, allCategories, allPayments } = await fetchRawData();
    const peopleMap = new Map(allPeople.map((p) => [p.id, p.name]));
    const categoryMap = new Map(allCategories.map((c) => [c.id, c.name]));

    let result = hydratePayments(allPayments, peopleMap, categoryMap);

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
  } catch (error) {
    wrapDbError('listPayments', error);
  }
}

export async function createPayment(input: {
  personId: number;
  categoryId: number;
  amount: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  description?: string;
  confirmOverpayment?: boolean;
}) {
  try {
    return await db.transaction(async (tx) => {
      const [target] = await tx
        .select()
        .from(participantTargets)
        .where(
          and(
            eq(participantTargets.personId, input.personId),
            eq(participantTargets.categoryId, input.categoryId),
          ),
        )
        .limit(1);

      if (!target) {
        throw new ServiceError(
          'Peserta belum terdaftar dengan target pada kategori ini. Tambahkan peserta dan atur target terlebih dahulu.',
          400,
        );
      }

      const existingRows = await tx
        .select({ amount: payments.amount })
        .from(payments)
        .where(
          and(
            eq(payments.personId, input.personId),
            eq(payments.categoryId, input.categoryId),
          ),
        );

      const currentPaid = existingRows.reduce((s, r) => s + Number(r.amount), 0);
      const targetAmount = Number(target.targetAmount);
      const newTotal = currentPaid + input.amount;
      const isOver = newTotal > targetAmount;

      if (isOver && !input.confirmOverpayment) {
        throw new ServiceError(
          'Nominal pembayaran melebihi sisa target peserta.',
          409,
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

      const [created] = await tx
        .insert(payments)
        .values({
          personId: input.personId,
          categoryId: input.categoryId,
          amount: input.amount,
          paymentDate: input.paymentDate,
          paymentMethod: input.paymentMethod,
          description: (input.description ?? '').trim(),
          isOverpayment: isOver,
        })
        .returning();

      return created;
    });
  } catch (error) {
    wrapDbError('createPayment', error);
  }
}

export async function updatePayment(
  id: number,
  input: {
    amount: number;
    paymentDate: string;
    paymentMethod: PaymentMethod;
    description?: string;
    confirmOverpayment?: boolean;
  },
) {
  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(payments)
        .where(eq(payments.id, id))
        .limit(1);

      if (!existing) {
        throw new ServiceError('Transaksi pembayaran tidak ditemukan.', 404);
      }

      const [target] = await tx
        .select()
        .from(participantTargets)
        .where(
          and(
            eq(participantTargets.personId, existing.personId),
            eq(participantTargets.categoryId, existing.categoryId),
          ),
        )
        .limit(1);

      const otherRows = await tx
        .select({ amount: payments.amount })
        .from(payments)
        .where(
          and(
            eq(payments.personId, existing.personId),
            eq(payments.categoryId, existing.categoryId),
            ne(payments.id, id),
          ),
        );

      const otherPaid = otherRows.reduce((s, r) => s + Number(r.amount), 0);
      const targetAmount = target ? Number(target.targetAmount) : 0;
      const newTotal = otherPaid + input.amount;
      const isOver = target ? newTotal > targetAmount : false;

      if (target && isOver && !input.confirmOverpayment) {
        throw new ServiceError(
          'Perubahan nominal membuat total pembayaran melebihi target peserta.',
          409,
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

      const [updated] = await tx
        .update(payments)
        .set({
          amount: input.amount,
          paymentDate: input.paymentDate,
          paymentMethod: input.paymentMethod,
          description: (input.description ?? '').trim(),
          isOverpayment: isOver,
          updatedAt: new Date(),
        })
        .where(eq(payments.id, id))
        .returning();

      return updated;
    });
  } catch (error) {
    wrapDbError('updatePayment', error);
  }
}

export async function deletePayment(id: number) {
  try {
    const [deleted] = await db
      .delete(payments)
      .where(eq(payments.id, id))
      .returning();
    if (!deleted) {
      throw new ServiceError('Transaksi pembayaran tidak ditemukan.', 404);
    }
    return deleted;
  } catch (error) {
    wrapDbError('deletePayment', error);
  }
}

export async function getCategoryReport(
  categoryId: number,
): Promise<ReportCategoryResponse> {
  try {
    const [settings, detail] = await Promise.all([
      getSettings(),
      getCategoryDetail(categoryId),
    ]);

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
  } catch (error) {
    wrapDbError('getCategoryReport', error);
  }
}

export async function getPersonReport(
  personId: number,
): Promise<ReportPersonResponse> {
  try {
    const [settings, detail] = await Promise.all([
      getSettings(),
      getPersonDetail(personId),
    ]);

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
  } catch (error) {
    wrapDbError('getPersonReport', error);
  }
}
