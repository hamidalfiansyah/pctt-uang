import { relations } from 'drizzle-orm';
import {
  bigint,
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// Single-admin enforcement at the database level via id = 1 primary key.
export const admins = pgTable('admins', {
  id: integer('id').primaryKey(),
  firebaseUid: text('firebase_uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default(''),
  photoUrl: text('photo_url').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Single-row application settings (id = 1).
export const appSettings = pgTable('app_settings', {
  id: integer('id').primaryKey(),
  organizationName: text('organization_name').notNull().default('Catatan Kas'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const people = pgTable('people', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  phone: text('phone').notNull().default(''),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  startDate: text('start_date').notNull(), // YYYY-MM-DD
  endDate: text('end_date'), // Optional YYYY-MM-DD
  status: text('status').notNull().default('active'), // 'active' | 'inactive'
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const participantTargets = pgTable(
  'participant_targets',
  {
    id: serial('id').primaryKey(),
    personId: integer('person_id')
      .notNull()
      .references(() => people.id, { onDelete: 'cascade' }),
    categoryId: integer('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'cascade' }),
    targetAmount: bigint('target_amount', { mode: 'number' }).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('participant_targets_person_category_idx').on(
      table.personId,
      table.categoryId,
    ),
  ],
);

export const targetHistory = pgTable('target_history', {
  id: serial('id').primaryKey(),
  participantTargetId: integer('participant_target_id')
    .notNull()
    .references(() => participantTargets.id, { onDelete: 'cascade' }),
  oldTarget: bigint('old_target', { mode: 'number' }).notNull(),
  newTarget: bigint('new_target', { mode: 'number' }).notNull(),
  changeNote: text('change_note').notNull().default(''),
  changedAt: timestamp('changed_at').defaultNow().notNull(),
});

// Payments reference person and category directly so target edits never touch payment history.
export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  personId: integer('person_id')
    .notNull()
    .references(() => people.id, { onDelete: 'cascade' }),
  categoryId: integer('category_id')
    .notNull()
    .references(() => categories.id, { onDelete: 'cascade' }),
  amount: bigint('amount', { mode: 'number' }).notNull(),
  paymentDate: text('payment_date').notNull(), // YYYY-MM-DD
  paymentMethod: text('payment_method').notNull().default('Tunai'), // 'Tunai' | 'Transfer' | 'Lainnya'
  description: text('description').notNull().default(''),
  isOverpayment: boolean('is_overpayment').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const peopleRelations = relations(people, ({ many }) => ({
  targets: many(participantTargets),
  payments: many(payments),
}));

export const categoriesRelations = relations(categories, ({ many }) => ({
  targets: many(participantTargets),
  payments: many(payments),
}));

export const participantTargetsRelations = relations(
  participantTargets,
  ({ one, many }) => ({
    person: one(people, {
      fields: [participantTargets.personId],
      references: [people.id],
    }),
    category: one(categories, {
      fields: [participantTargets.categoryId],
      references: [categories.id],
    }),
    history: many(targetHistory),
  }),
);

export const targetHistoryRelations = relations(targetHistory, ({ one }) => ({
  participantTarget: one(participantTargets, {
    fields: [targetHistory.participantTargetId],
    references: [participantTargets.id],
  }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  person: one(people, {
    fields: [payments.personId],
    references: [people.id],
  }),
  category: one(categories, {
    fields: [payments.categoryId],
    references: [categories.id],
  }),
}));
