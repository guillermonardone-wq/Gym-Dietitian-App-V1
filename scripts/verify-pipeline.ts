/**
 * End-to-end verification of the guide generation pipeline (M1).
 *
 * Two modes:
 *
 * 1. In-process (default): invokes the real POST /api/guides/generate route
 *    handler directly against DATABASE_URL. Requires the DB to be migrated
 *    and seeded (npm run db:seed). If ANTHROPIC_API_KEY is absent, Claude is
 *    MOCKED at the fetch boundary and the script says so loudly.
 *
 *      DATABASE_URL=... JWT_SECRET=... ENCRYPTION_KEY=... npm run verify:pipeline
 *
 * 2. HTTP (set BASE_URL): drives a running deployment over HTTP using the
 *    seeded test client credentials. Use this against production after
 *    deploy. DB row assertions run only if DATABASE_URL is also provided.
 *
 *      BASE_URL=https://thegymdietitian.com TEST_CLIENT_PASSWORD=... npm run verify:pipeline
 *
 * Asserts:
 *  - POST /api/guides/generate creates a GuideGenerationJob that finishes
 *    'completed' (created as 'processing', enum default 'queued')
 *  - Guide + GuideVersion rows created and linked to the job
 *  - raw_response, prompt_text, prompt_hash, input/output/total tokens
 *    persisted on the job row
 *  - Idempotency: a second call returns the existing guide (created: false)
 *    and creates no new job
 */

import { PrismaClient } from '@prisma/client';

const TEST_CLIENT_EMAIL =
  process.env.TEST_CLIENT_EMAIL || 'test.client@thegymdietitian.com';

const results: string[] = [];
let failures = 0;

function pass(msg: string) {
  results.push(`  PASS  ${msg}`);
}

function fail(msg: string) {
  failures += 1;
  results.push(`  FAIL  ${msg}`);
}

function check(condition: unknown, msg: string) {
  if (condition) pass(msg);
  else fail(msg);
}

function banner(text: string) {
  console.log('\n' + '='.repeat(72));
  console.log(text);
  console.log('='.repeat(72));
}

// ---------------------------------------------------------------------------
// Mocked Claude response (used when ANTHROPIC_API_KEY is absent)
// ---------------------------------------------------------------------------

function buildMockClaudeBody(requestBody: {
  model: string;
  messages: Array<{ content: string }>;
}) {
  // Reproduce every manifest section heading the prompt asks for so
  // validateGeneratedGuideContent passes.
  const prompt = requestBody.messages[0]?.content || '';
  const sectionBlock = prompt.split('Guide sections in required order:\n')[1] || '';
  const titles = sectionBlock
    .split('\n\n')[0]
    .split('\n')
    .map((line) => line.replace(/^\d+\.\s*/, '').trim())
    .filter(Boolean);

  const sections = titles
    .map(
      (title) =>
        `## ${title}\n\nThis is mocked guide content for the "${title}" section. ` +
        'It exists so the deterministic parts of the pipeline (validation, ' +
        'persistence, idempotency) can be verified without an Anthropic API key.'
    )
    .join('\n\n');

  const text = `# Mocked Personalized Guide\n\n${sections}\n`;

  return {
    id: 'msg_mocked_verify_pipeline',
    type: 'message',
    role: 'assistant',
    model: requestBody.model,
    stop_reason: 'end_turn',
    content: [{ type: 'text', text }],
    usage: { input_tokens: 1234, output_tokens: 2345 },
  };
}

function installClaudeMock() {
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: any, init?: any) => {
    const url = typeof input === 'string' ? input : input?.url || String(input);
    if (url.includes('api.anthropic.com')) {
      const requestBody = JSON.parse(init?.body || '{}');
      return new Response(JSON.stringify(buildMockClaudeBody(requestBody)), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    return realFetch(input, init);
  }) as typeof fetch;
}

// ---------------------------------------------------------------------------
// In-process mode
// ---------------------------------------------------------------------------

async function runInProcess() {
  for (const name of ['DATABASE_URL', 'JWT_SECRET', 'ENCRYPTION_KEY']) {
    if (!process.env[name]) {
      console.error(`Missing required env var for in-process mode: ${name}`);
      process.exit(1);
    }
  }

  // Which classification the seeded intake should resolve to. Defaults to the
  // STANDARD test client; set to RECOMP_ON_PROTOCOL with the GLP-1 client.
  const expectedClassification =
    process.env.EXPECTED_CLASSIFICATION || 'STANDARD_BODY_RECOMP';

  const mocked = !process.env.ANTHROPIC_API_KEY;
  if (mocked) {
    banner(
      '*** ANTHROPIC_API_KEY IS NOT SET ***\n' +
        '*** RUNNING IN MOCKED-CLAUDE MODE ***\n' +
        'The HTTP call to api.anthropic.com is intercepted and answered with\n' +
        'canned content. Everything else (auth, DB writes, validation,\n' +
        'idempotency) is the real pipeline. Set ANTHROPIC_API_KEY to verify\n' +
        'the real model call.'
    );
    process.env.ANTHROPIC_API_KEY = 'mock-key-verify-pipeline';
    installClaudeMock();
  } else {
    banner('ANTHROPIC_API_KEY detected - running against the REAL Claude API.');
  }

  // Imported lazily so the fetch mock and env defaults are in place first.
  const jwt = (await import('jsonwebtoken')).default;
  const { POST } = await import('../src/app/api/guides/generate/route');
  const { NextRequest } = await import('next/server');

  const prisma = new PrismaClient();

  try {
    const client = await prisma.user.findUnique({
      where: { email: TEST_CLIENT_EMAIL },
    });
    if (!client) {
      console.error(
        `Seeded test client ${TEST_CLIENT_EMAIL} not found. Run: npm run db:seed`
      );
      process.exit(1);
    }

    const intake = await prisma.intakeRecord.findFirst({
      where: { user_id: client.id },
      orderBy: { version: 'desc' },
    });
    if (!intake) {
      console.error('Seeded intake record not found. Run: npm run db:seed');
      process.exit(1);
    }
    pass(`Seeded test client + intake found (intake ${intake.id})`);

    const promptTemplate = await prisma.promptTemplate.findFirst({
      where: { section_type: 'guide_generation_system', active: true },
    });
    check(!!promptTemplate, 'Active guide_generation_system PromptTemplate exists');

    // Clean up artifacts from previous verification runs so idempotency
    // is asserted from a known state.
    const priorGuides = await prisma.guide.findMany({
      where: { user_id: client.id },
      select: { id: true },
    });
    if (priorGuides.length > 0) {
      const ids = priorGuides.map((g) => g.id);
      await prisma.guideGenerationJob.deleteMany({ where: { user_id: client.id } });
      await prisma.guideVersion.deleteMany({ where: { guide_id: { in: ids } } });
      await prisma.guide.deleteMany({ where: { id: { in: ids } } });
      console.log(`(cleaned up ${ids.length} guide(s) from previous runs)`);
    } else {
      await prisma.guideGenerationJob.deleteMany({ where: { user_id: client.id } });
    }

    // "Login": mint the same access token POST /api/auth/login would issue.
    const accessToken = jwt.sign(
      { userId: client.id, email: client.email, role: client.role },
      process.env.JWT_SECRET as string,
      { expiresIn: '15m' }
    );
    pass('Authenticated as seeded client (JWT minted with JWT_SECRET)');

    const makeRequest = () =>
      new NextRequest('http://localhost/api/guides/generate', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ intakeId: intake.id }),
      });

    // ---- First call: should generate ------------------------------------
    const startedAt = Date.now();
    const firstResponse = await POST(makeRequest());
    const firstBody = await firstResponse.json();
    console.log(
      `First generate call: HTTP ${firstResponse.status} in ${Date.now() - startedAt}ms`
    );

    check(firstResponse.status === 201, `First call returns 201 (got ${firstResponse.status})`);
    check(firstBody?.data?.created === true, 'First call reports created: true');
    const guideId = firstBody?.data?.guide?.id;
    const jobId = firstBody?.data?.generationJobId;
    check(!!guideId, 'First call returns a guide id');
    check(!!jobId, 'First call returns a generationJobId');

    if (!guideId || !jobId) {
      console.error(JSON.stringify(firstBody, null, 2));
      throw new Error('Generation failed; aborting remaining assertions.');
    }

    // ---- Job row assertions ----------------------------------------------
    const job = await prisma.guideGenerationJob.findUnique({ where: { id: jobId } });
    check(!!job, 'GuideGenerationJob row exists');
    if (job) {
      check(
        job.status === 'completed',
        `Job progressed to completed (status: ${job.status}; created as 'processing', enum default 'queued')`
      );
      check(job.guide_id === guideId, 'Job row links to the created guide');
      check(!!job.prompt_text, 'Compiled prompt persisted on job (prompt_text)');
      check(!!job.prompt_hash, 'Prompt hash persisted on job (prompt_hash)');
      check(!!job.raw_response, 'Raw Claude response persisted on job (raw_response)');
      check(!!job.parsed_content, 'Parsed content persisted on job (parsed_content)');
      check(
        typeof job.input_tokens === 'number' && job.input_tokens > 0,
        `Input tokens persisted (${job.input_tokens})`
      );
      check(
        typeof job.output_tokens === 'number' && job.output_tokens > 0,
        `Output tokens persisted (${job.output_tokens})`
      );
      check(
        job.total_tokens === (job.input_tokens || 0) + (job.output_tokens || 0),
        `Total tokens persisted and consistent (${job.total_tokens})`
      );
      check(!!job.completed_at, 'Job completed_at set');
      check(!!job.validation_result, 'Validation result persisted on job');

      // Prompt template resolution: RECOMP_ON_PROTOCOL must use its variant;
      // other classifications use the default (classification = null) template.
      if (job.prompt_template_id) {
        const template = await prisma.promptTemplate.findUnique({
          where: { id: job.prompt_template_id },
        });
        const expectedVariant =
          expectedClassification === 'RECOMP_ON_PROTOCOL'
            ? 'RECOMP_ON_PROTOCOL'
            : null;
        check(
          template?.classification === expectedVariant,
          `Job used the ${expectedVariant ?? 'default'} prompt template variant (got ${template?.classification ?? 'null'})`
        );
      }
    }

    // ---- Guide + version assertions ---------------------------------------
    const guide = await prisma.guide.findUnique({
      where: { id: guideId },
      include: { guide_versions: true },
    });
    check(!!guide, 'Guide row created');
    if (guide) {
      check(guide.status === 'draft', 'Guide status is draft');
      check(
        guide.classification === expectedClassification,
        `Guide classification is ${expectedClassification} (got ${guide.classification})`
      );
      check(guide.content.length >= 500, `Guide content non-trivial (${guide.content.length} chars)`);
      check(guide.guide_versions.length === 1, 'Exactly one GuideVersion created');
      check(
        guide.guide_versions[0]?.generation_job_id === jobId,
        'GuideVersion links back to the generation job'
      );
    }

    const refreshedUser = await prisma.user.findUnique({ where: { id: client.id } });
    check(
      refreshedUser?.client_lifecycle_state === 'guide_draft',
      `Client lifecycle promoted to guide_draft (now: ${refreshedUser?.client_lifecycle_state})`
    );

    // ---- Idempotency -------------------------------------------------------
    const jobCountBefore = await prisma.guideGenerationJob.count({
      where: { user_id: client.id },
    });
    const secondResponse = await POST(makeRequest());
    const secondBody = await secondResponse.json();
    const jobCountAfter = await prisma.guideGenerationJob.count({
      where: { user_id: client.id },
    });

    check(secondResponse.status === 200, `Second call returns 200 (got ${secondResponse.status})`);
    check(secondBody?.data?.created === false, 'Second call reports created: false');
    check(
      secondBody?.data?.guide?.id === guideId,
      'Second call returns the existing guide'
    );
    check(
      jobCountAfter === jobCountBefore,
      `No new generation job on second call (${jobCountBefore} -> ${jobCountAfter})`
    );

    // ---- Audit trail -------------------------------------------------------
    const auditEntry = await prisma.auditLog.findFirst({
      where: { action: 'GUIDE_GENERATED', resource_id: guideId },
    });
    check(!!auditEntry, 'GUIDE_GENERATED audit log entry written');
  } finally {
    await prisma.$disconnect();
  }
}

// ---------------------------------------------------------------------------
// HTTP mode (BASE_URL set) - for verifying a running deployment
// ---------------------------------------------------------------------------

async function runOverHttp(baseUrl: string) {
  banner(`HTTP mode against ${baseUrl}`);

  if (!process.env.ANTHROPIC_API_KEY) {
    console.log(
      'Note: mocked-Claude mode is not possible over HTTP; the server must\n' +
        'have ANTHROPIC_API_KEY configured or generation will fail.'
    );
  }

  const password = process.env.TEST_CLIENT_PASSWORD;
  if (!password) {
    console.error('HTTP mode requires TEST_CLIENT_PASSWORD (the seeded client password).');
    process.exit(1);
  }

  const health = await fetch(`${baseUrl}/api/health`);
  const healthBody = await health.json();
  check(health.ok, `/api/health reachable (status ${healthBody.status})`);
  check(
    healthBody.database?.status === 'connected',
    'Health check reports database connected'
  );

  const login = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: TEST_CLIENT_EMAIL, password }),
  });
  const loginBody = await login.json();
  const accessToken =
    loginBody?.data?.accessToken ||
    loginBody?.data?.tokens?.accessToken ||
    loginBody?.accessToken;
  check(login.ok && !!accessToken, `Login as ${TEST_CLIENT_EMAIL} succeeded`);
  if (!accessToken) {
    console.error(JSON.stringify(loginBody, null, 2));
    process.exit(1);
  }

  const generate = async () =>
    fetch(`${baseUrl}/api/guides/generate`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({}),
    });

  const first = await generate();
  const firstBody = await first.json();
  check(
    first.status === 201 || first.status === 200,
    `Generate call succeeded (HTTP ${first.status})`
  );
  const guideId = firstBody?.data?.guide?.id;
  check(!!guideId, 'Generate returned a guide id');

  const second = await generate();
  const secondBody = await second.json();
  check(second.status === 200, `Second call returns 200 (got ${second.status})`);
  check(secondBody?.data?.created === false, 'Second call reports created: false');
  check(secondBody?.data?.guide?.id === guideId, 'Second call returns the existing guide');

  console.log(
    '\nFor job-row assertions (raw response, prompts, token counts), run the\n' +
      'in-process mode with DATABASE_URL pointed at the same database.'
  );
}

// ---------------------------------------------------------------------------

async function main() {
  banner('The Gym Dietitian - guide generation pipeline verification');

  if (process.env.BASE_URL) {
    await runOverHttp(process.env.BASE_URL.replace(/\/$/, ''));
  } else {
    await runInProcess();
  }

  console.log('\nResults:');
  for (const line of results) console.log(line);
  console.log(
    `\n${failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`} (${results.length} total)`
  );
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error('\nVerification aborted:', error);
  console.log('\nPartial results:');
  for (const line of results) console.log(line);
  process.exit(1);
});
