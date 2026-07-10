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

// PLACEHOLDER skeleton for the RECOMP_ON_PROTOCOL (GLP-1) variant.
// TODO(Sandra): replace with the approved on-protocol master prompt. The
// structural skeleton below encodes the required framing; keep the guardrails
// (lean-mass framing, protein-first architecture, appetite-aware portioning,
// resistance-training-day nutrition, additive voice, zero weight-loss language).
const PLACEHOLDER_RECOMP_ON_PROTOCOL_PROMPT = `[PLACEHOLDER - NOT SANDRA'S ON-PROTOCOL MASTER PROMPT]

You are the intelligence layer for The Gym Dietitian, writing for a client who
is on a GLP-1 protocol under a prescriber's care. Structural requirements for
this variant:

- LEAN-MASS PRESERVATION FRAMING: the goal is protecting and building lean mass
  while the medication manages appetite. Never frame this as a weight-loss plan.
- PROTEIN-FIRST MEAL ARCHITECTURE: every eating occasion leads with protein and
  clears the per-meal protein minimum before anything else.
- APPETITE-AWARE PORTIONING: assume reduced appetite. Prefer fewer, denser
  eating occasions and fortified options over large plates.
- RESISTANCE-TRAINING-DAY NUTRITION: give specific around-training guidance to
  drive the lean-mass adaptation the protein supports.
- ADDITIVE VOICE: tell the client what to add and build, never what to cut,
  restrict, or lose. Direct and credential-led.
- ZERO WEIGHT-LOSS LANGUAGE: do not use "weight loss", "shrink", "cut",
  "diet", or scale-centric framing anywhere.

Use the provided manifest section titles in order, one level-2 heading each,
clean Markdown.

[END PLACEHOLDER - replace this entire body with the approved on-protocol prompt]`;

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

// GLP-1 test client. Symptom-free (so no clinical trigger) with a medication
// section marking active GLP-1 use; classification is left NULL so the
// pipeline's engine selects RECOMP_ON_PROTOCOL end-to-end.
const GLP1_CLIENT_INTAKE_DATA = {
  type: 'nutrition-type-quiz',
  nutritionTypeQuiz: {
    formData: {
      gi_symptoms: {
        bloating: 'sometimes',
        gas: 'never',
        diarrhea: 'never',
        constipation: 'sometimes',
        acid_reflux: 'never',
        nausea: 'rarely',
        cramping: 'never',
      },
      skin_symptoms: {
        acne: 'never',
        eczema: 'never',
        rosacea: 'never',
        rashes: 'never',
        dry_skin: 'never',
      },
      joint_muscle_symptoms: {
        unexplained_joint_pain: 'never',
        chronic_headaches: 'never',
      },
      has_autoimmune: false,
      training_frequency: 3,
      training_split: 'upper_lower',
      training_years: 2,
      tracking_comfort: 3,
    },
    result: null,
  },
  medication: {
    onGlp1: true,
    medicationName: 'tirzepatide',
    currentDose: '5mg',
    titrationStage: 'stable',
    prescriberSupervised: true,
    weeksOnMedication: 16,
    appetiteSuppression: 'moderate',
    bodyCompositionDataAvailable: false,
  },
  personalInfo: {
    firstName: 'Jordan',
    lastName: 'Okafor',
    dateOfBirth: '1986-09-02T00:00:00.000Z',
    sex: 'female',
    height: '5\'6"',
    heightUnit: 'ft',
    weight: 188,
    weightUnit: 'lbs',
  },
  trainingProfile: {
    frequency: '3 days per week',
    type: ['strength'],
    split: 'upper_lower',
    yearsOfExperience: 2,
    currentGoal: 'Preserve and build lean mass while on medication',
  },
  goals: {
    primaryGoal: 'Hold onto muscle and strength while on a GLP-1',
    readinessLevel: 'high',
  },
};

/**
 * Idempotently create a guide_generation_system prompt template for a given
 * classification variant (null = default). Uses findFirst + create because a
 * compound unique with a NULL column can't be targeted by Prisma upsert.
 */
async function upsertPromptTemplate(
  classification: ClassificationType | null,
  content: string
) {
  const existing = await prisma.promptTemplate.findFirst({
    where: {
      section_type: 'guide_generation_system',
      classification,
      version: 1,
    },
  });
  if (existing) return existing;
  return prisma.promptTemplate.create({
    data: {
      section_type: 'guide_generation_system',
      classification,
      version: 1,
      content,
      active: true,
    },
  });
}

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

  // 2. Active default prompt template for guide generation (PLACEHOLDER body).
  // Prisma cannot target a compound unique whose column is NULL, so upsert the
  // default (classification = null) via findFirst + create for idempotency.
  const promptTemplate = await upsertPromptTemplate(
    null,
    PLACEHOLDER_GUIDE_SYSTEM_PROMPT
  );
  console.log(
    `Prompt template (default): ${promptTemplate.section_type} v${promptTemplate.version} (PLACEHOLDER - awaiting Sandra's master prompt)`
  );

  // 2b. RECOMP_ON_PROTOCOL prompt template variant (PLACEHOLDER skeleton)
  const onProtocolTemplate = await upsertPromptTemplate(
    ClassificationType.RECOMP_ON_PROTOCOL,
    PLACEHOLDER_RECOMP_ON_PROTOCOL_PROMPT
  );
  console.log(
    `Prompt template (RECOMP_ON_PROTOCOL): ${onProtocolTemplate.section_type} v${onProtocolTemplate.version} (PLACEHOLDER skeleton - awaiting Sandra's on-protocol master prompt)`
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

  // 4. GLP-1 test client (classification left NULL so the engine selects it)
  const glp1Email = 'test.glp1@thegymdietitian.com';
  const glp1Password = process.env.TEST_CLIENT_PASSWORD || randomPassword();
  const glp1Client = await prisma.user.upsert({
    where: { email: glp1Email },
    update: {},
    create: {
      email: glp1Email,
      full_name: 'Jordan Okafor',
      password_hash: await bcrypt.hash(glp1Password, SALT_ROUNDS),
      role: UserRole.CLIENT,
      client_lifecycle_state: 'intake_complete',
      email_verified: true,
    },
  });
  console.log(`GLP-1 test client: ${glp1Client.email}`);
  if (!process.env.TEST_CLIENT_PASSWORD) {
    console.log(`  Generated GLP-1 client password (shown once): ${glp1Password}`);
  }

  const glp1Intake = await prisma.intakeRecord.upsert({
    where: {
      user_id_version: {
        user_id: glp1Client.id,
        version: 1,
      },
    },
    update: {},
    create: {
      user_id: glp1Client.id,
      version: 1,
      data: GLP1_CLIENT_INTAKE_DATA,
      // classification intentionally omitted (NULL) so the pipeline classifies
      submitted_at: new Date(),
    },
  });
  console.log(
    `GLP-1 intake record: ${glp1Intake.id} (v${glp1Intake.version}, classification: ${glp1Intake.classification ?? 'null (engine-resolved)'})`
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
