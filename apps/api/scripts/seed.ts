import 'reflect-metadata';
import * as bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const seedDemoPassword = process.env.SEED_DEMO_PASSWORD;

if (!seedDemoPassword || seedDemoPassword.length < 8) {
  throw new Error(
    'SEED_DEMO_PASSWORD must be set to a password of at least 8 characters before seeding.',
  );
}

const DEMO_PASSWORD: string = seedDemoPassword;

const daysFromNow = (days: number, hours = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(date.getHours() + hours);
  return date;
};

/**
 * Deletes everything in dependency order.
 *
 * A single `TRUNCATE ... CASCADE` would be shorter, but it is Postgres-only
 * syntax in a script that is also the example of how the tables relate; the
 * order below is the order the schema's foreign keys require.
 */
const reset = async () => {
  await prisma.notification.deleteMany();
  await prisma.babyLog.deleteMany();
  await prisma.babyProfile.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.budget.deleteMany();
  await prisma.calendarEvent.deleteMany();
  await prisma.task.deleteMany();
  await prisma.familyInvitation.deleteMany();
  await prisma.familyMembership.deleteMany();
  await prisma.session.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.family.deleteMany();
  await prisma.user.deleteMany();
};

const seed = async () => {
  await reset();

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  const israel = await prisma.user.create({
    data: {
      email: 'demo@shlanu.app',
      displayName: 'ישראל ישראלי',
      passwordHash,
      preferredLocale: 'he',
      timezone: 'Asia/Jerusalem',
    },
  });

  const sarah = await prisma.user.create({
    data: {
      email: 'sarah@shlanu.app',
      displayName: 'שרה ישראלי',
      passwordHash,
      preferredLocale: 'he',
      timezone: 'Asia/Jerusalem',
    },
  });

  const family = await prisma.family.create({
    data: {
      name: 'משפחת ישראלי',
      defaultLocale: 'he',
      defaultCurrency: 'ILS',
      timezone: 'Asia/Jerusalem',
    },
  });

  await prisma.familyMembership.createMany({
    data: [
      { familyId: family.id, userId: israel.id, role: 'OWNER' },
      { familyId: family.id, userId: sarah.id, role: 'MEMBER' },
    ],
  });

  await prisma.task.createMany({
    data: [
      {
        familyId: family.id,
        title: 'קניות שבועיות',
        description: 'לקנות מזון לשבוע',
        status: 'OPEN',
        priority: 'MEDIUM',
        category: 'בית',
        assigneeUserId: israel.id,
        dueAt: daysFromNow(0, 4),
        createdByUserId: israel.id,
      },
      {
        familyId: family.id,
        title: 'תיקון הרכב',
        status: 'IN_PROGRESS',
        priority: 'HIGH',
        category: 'רכב',
        assigneeUserId: sarah.id,
        dueAt: daysFromNow(3),
        createdByUserId: israel.id,
      },
      {
        familyId: family.id,
        title: 'איסוף הילדים מהגן',
        status: 'COMPLETED',
        priority: 'MEDIUM',
        category: 'ילדים',
        assigneeUserId: sarah.id,
        createdByUserId: sarah.id,
        completedAt: new Date(),
      },
      {
        familyId: family.id,
        title: 'תשלום ארנונה',
        status: 'OPEN',
        priority: 'URGENT',
        category: 'כספים',
        assigneeUserId: israel.id,
        dueAt: daysFromNow(-2),
        createdByUserId: sarah.id,
      },
    ],
  });

  await prisma.calendarEvent.createMany({
    data: [
      {
        familyId: family.id,
        title: 'ארוחת ערב משפחתית',
        startsAt: daysFromNow(0, 3),
        endsAt: daysFromNow(0, 5),
        timezone: 'Asia/Jerusalem',
        category: 'משפחה',
        createdByUserId: israel.id,
      },
      {
        familyId: family.id,
        title: 'פגישת הורים',
        startsAt: daysFromNow(2, 1),
        endsAt: daysFromNow(2, 2),
        location: 'בית הספר היסודי',
        timezone: 'Asia/Jerusalem',
        category: 'ילדים',
        createdByUserId: sarah.id,
      },
    ],
  });

  // Twins: the case the baby switcher and the colours exist for, and the one
  // that shows up worst on a dashboard that assumes one baby.
  const noa = await prisma.babyProfile.create({
    data: {
      familyId: family.id,
      displayName: 'נועה',
      dateOfBirth: daysFromNow(-180),
      color: 'gold',
      trackingEnabled: true,
    },
  });

  const uri = await prisma.babyProfile.create({
    data: {
      familyId: family.id,
      displayName: 'אורי',
      dateOfBirth: daysFromNow(-180),
      color: 'forest',
      trackingEnabled: true,
    },
  });

  await prisma.babyLog.createMany({
    data: [
      {
        familyId: family.id,
        babyProfileId: noa.id,
        type: 'FEEDING',
        occurredAt: daysFromNow(0, -2),
        details: { amountMl: 120 },
        createdByUserId: sarah.id,
      },
      {
        familyId: family.id,
        babyProfileId: uri.id,
        type: 'FEEDING',
        occurredAt: daysFromNow(0, -3),
        details: { amountMl: 110 },
        createdByUserId: israel.id,
      },
      {
        familyId: family.id,
        babyProfileId: noa.id,
        type: 'SLEEP',
        occurredAt: daysFromNow(0, -5),
        endedAt: daysFromNow(0, -3),
        createdByUserId: israel.id,
      },
      {
        familyId: family.id,
        babyProfileId: uri.id,
        type: 'DIAPER',
        occurredAt: daysFromNow(0, -1),
        details: { diaperType: 'WET' },
        createdByUserId: sarah.id,
      },
    ],
  });

  await prisma.budget.create({
    data: {
      familyId: family.id,
      name: 'תקציב חודשי',
      amount: 15000,
      currency: 'ILS',
      period: 'MONTHLY',
    },
  });

  await prisma.expense.createMany({
    data: [
      {
        familyId: family.id,
        amount: 1350,
        currency: 'ILS',
        category: 'מזון',
        description: 'קניות שבועיות',
        occurredAt: daysFromNow(-1),
        createdByUserId: israel.id,
      },
      {
        familyId: family.id,
        amount: 420,
        currency: 'ILS',
        category: 'תחבורה',
        description: 'דלק',
        occurredAt: daysFromNow(-3),
        createdByUserId: sarah.id,
      },
      {
        familyId: family.id,
        amount: 260,
        currency: 'ILS',
        category: 'פנאי',
        description: 'קולנוע',
        occurredAt: daysFromNow(-5),
        createdByUserId: sarah.id,
      },
    ],
  });

  await prisma.notification.create({
    data: {
      familyId: family.id,
      recipientUserId: israel.id,
      type: 'TASK_DUE',
      title: 'תשלום ארנונה מתקרב',
      message: 'המשימה "תשלום ארנונה" עברה את תאריך היעד',
      relatedEntityType: 'Task',
    },
  });

  console.log('Seed data created successfully.');
  console.log('Demo accounts:');
  console.log('  - demo account (password: the SEED_DEMO_PASSWORD you set)');
  console.log('  - demo account (password: the SEED_DEMO_PASSWORD you set)');
};

seed()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
