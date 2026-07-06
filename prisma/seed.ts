import { randomBytes } from 'node:crypto';
import { PrismaClient, UserRole, ClassificationType } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const SALT_ROUNDS = 10; // keep in sync with src/lib/auth.ts

// PLACEHOLDER prompt template.
// TODO(Sandra): replace with the real master guide-generation system prompt
// before generating guides for real clients. Insert a new PromptTemplate row
// with version 2 (and active=true) rather than editing this row, so the
// version history of what generated each guide is preserved.
const PLACEHOLDER_GUIDE_SYSTEM_PROMPT = `[PLACEHOLDER - NOT SANDRA'S MASTER PROMPT]

You are the intelligence layer for The Gym Dietitian. Write a highly practical
personalized nutrition guide for a single client. Keep the voice direct,
supportive, and specific. Do not mention AI, prompts, or internal reasoning.
Use the provided manifest section titles in order. Output clean Markdown with
one level-2 heading for each section. Keep the full guide concise and useful,
roughly 900 to 1200 words total. Every section should contain concrete
actions, examples, and where relevant, food ideas, meal timing, and adherence
guidance.

[END PLACEHOLDER - replace this entire body with the approved master prompt]`;

// Complete, realistic 7-section intake for a STANDARD_BODY_RECOMP client,
// plus the nutrition-type-quiz payload the guide-generation pipeline reads
// (extractGuideGenerationContext requires type === 'nutrition-type-quiz').
const TEST_CLIENT_INTAKE_DATA = {
  type: 'nutrition-type-quiz',
  nutritionTypeQuiz: {
    formData: {
      gi_symptoms: {
        bloating: 'rarely',
        gas: 'rarely',
        diarrhea: 'never',
        constipation: 'never',
        acid_reflux: 'never',
        nausea: 'never',
        cramping: 'never',
      },
      skin_symptoms: {
        acne: 'rarely',
        eczema: 'never',
        rosacea: 'never',
        rashes: 'never',
        dry_skin: 'sometimes',
      },
      joint_muscle_symptoms: {
        unexplained_joint_pain: 'never',
        chronic_headaches: 'rarely',
      },
      has_autoimmune: false,
      training_frequency: 4,
      training_split: 'upper_lower',
      training_years: 3,
      tracking_comfort: 3,
    },
    result: null,
  },
  personalInfo: {
    firstName: 'Taylor',
    lastName: 'Reyes',
    dateOfBirth: '1993-04-18T00:00:00.000Z',
    sex: 'male',
    height: '5\'10"',
    heightUnit: 'ft',
    weight: 192,
    weightUnit: 'lbs',
  },
  healthHistory: {
    conditions: [],
    medications: [],
    allergies: ['shellfish'],
    surgeries: ['ACL reconstruction (2018)'],
    familyHistory: 'Father has type 2 diabetes; mother healthy.',
  },
  symptomAssessment: {
    symptoms: [
      { name: 'post-lunch energy dip', severity: 3, frequency: 'most weekdays' },
      { name: 'occasional bloating after large meals', severity: 2, frequency: 'weekly' },
    ],
    notes: 'No red-flag symptoms; mainly energy management around training.',
  },
  trainingProfile: {
    frequency: '4 days per week',
    type: ['strength', 'conditioning'],
    split: 'upper_lower',
    yearsOfExperience: 3,
    currentGoal: 'Body recomposition - drop fat while holding muscle',
    injuryHistory: 'Left knee ACL repair 2018, fully rehabbed.',
  },
  nutritionHistory: {
    mealsPerDay: 3,
    waterIntakeOz: 70,
    supplements: ['whey protein', 'creatine monohydrate', 'vitamin D'],
    dietaryRestrictions: ['no shellfish'],
    cuisinePreferences: ['mexican', 'mediterranean', 'american'],
  },
  lifestyle: {
    occupation: 'Software developer (desk job)',
    hoursPerWeekWork: 45,
    sleepHoursPerNight: 6.5,
    stressLevel: 'moderate',
    alcoholConsumption: '2-3 drinks on weekends',
    smokerStatus: 'no',
  },
  goals: {
    primaryGoal: 'Recomposition: lose ~15 lbs of fat while maintaining strength',
    secondaryGoal: 'More consistent energy through the workday',
    timeframe: '6 months',
    barriers: ['work travel one week per month', 'late-night snacking'],
    readinessLevel: 'high',
    expectations: 'Wants a clear meal structure, not a rigid meal plan.',
  },
};

function randomPassword(): string {
  return randomBytes(12).toString('base64url');
}

async function main() {
  console.log('Seeding database...');

  // 1. Admin user (Sandra)
  const adminEmail = process.env.ADMIN_EMAIL || 'dietitiansandra@gmail.com';
  const adminPassword = process.env.ADMIN_PASSWORD || randomPassword();
  const adminUser = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      full_name: 'Sandra',
      password_hash: await bcrypt.hash(adminPassword, SALT_ROUNDS),
      role: UserRole.ADMIN,
      email_verified: true,
    },
  });
  console.log(`Admin user: ${adminUser.email}`);
  if (!process.env.ADMIN_PASSWORD) {
    console.log(
      `  Generated admin password (shown once, change after first login): ${adminPassword}`
    );
  }

  // 2. Active prompt template for guide generation (PLACEHOLDER body)
  const promptTemplate = await prisma.promptTemplate.upsert({
    where: {
      section_type_version: {
        section_type: 'guide_generation_system',
        version: 1,
      },
    },
    update: {},
    create: {
      section_type: 'guide_generation_system',
      version: 1,
      content: PLACEHOLDER_GUIDE_SYSTEM_PROMPT,
      active: true,
    },
  });
  console.log(
    `Prompt template: ${promptTemplate.section_type} v${promptTemplate.version} (PLACEHOLDER - awaiting Sandra's master prompt)`
  );

  // 3. Test client with a complete 7-section STANDARD_BODY_RECOMP intake
  const clientEmail = 'test.client@thegymdietitian.com';
  const clientPassword = process.env.TEST_CLIENT_PASSWORD || randomPassword();
  const testClient = await prisma.user.upsert({
    where: { email: clientEmail },
    update: {},
    create: {
      email: clientEmail,
      full_name: 'Taylor Reyes',
      password_hash: await bcrypt.hash(clientPassword, SALT_ROUNDS),
      role: UserRole.CLIENT,
      client_lifecycle_state: 'intake_complete',
      email_verified: true,
    },
  });
  console.log(`Test client: ${testClient.email}`);
  if (!process.env.TEST_CLIENT_PASSWORD) {
    console.log(`  Generated test client password (shown once): ${clientPassword}`);
  }

  const intake = await prisma.intakeRecord.upsert({
    where: {
      user_id_version: {
        user_id: testClient.id,
        version: 1,
      },
    },
    update: {},
    create: {
      user_id: testClient.id,
      version: 1,
      data: TEST_CLIENT_INTAKE_DATA,
      classification: ClassificationType.STANDARD_BODY_RECOMP,
      submitted_at: new Date(),
    },
  });
  console.log(
    `Intake record: ${intake.id} (v${intake.version}, ${intake.classification})`
  );

  console.log('Seeding complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
