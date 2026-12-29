import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import {
  extractTextFromUploadedResume,
  parseResumeLocally
} from './server/resumeParserEngine.ts';
import {
  tailorApplicationLocally,
  recalculateAtsAnalysisLocally
} from './server/atsTailorEngine.ts';
import { searchLiveJobsWithoutAiBilling } from './server/liveJobSearchEngine.ts';
import { importJobFromPublicUrl } from './server/jobUrlImporter.ts';
import {
  getPaystackCurrency,
  initializePaystackCheckout,
  isPaystackSecretConfigured,
  isValidPaidPlan,
  verifyPaystackTransaction
} from './server/paystackService.ts';

dotenv.config();

const app = express();
const portArgIndex = process.argv.indexOf('--port');
const PORT =
  portArgIndex !== -1 && process.argv[portArgIndex + 1]
    ? parseInt(process.argv[portArgIndex + 1], 10)
    : Number(process.env.DEV_PORT) || 3000;

app.use(express.json({ limit: '50mb' }));

// Environment-aware error response helper (hides internal diagnostics in production)
function buildSafeErrorResponse(
  error: unknown,
  fallbackMessage: string
): { status: number; body: { success: false; error: string; devDetails?: string } } {
  const isDev = process.env.NODE_ENV !== 'production';
  const rawMessage = error instanceof Error ? error.message : String(error || '');

  // Allow intentional user-facing validation errors through cleanly
  const isUserValidationError =
    rawMessage.includes('Please upload a CV') ||
    rawMessage.includes('No selectable text') ||
    rawMessage.includes('Could not read text') ||
    rawMessage.includes('uploaded file appears empty') ||
    rawMessage.includes('valid web address') ||
    rawMessage.includes('standard web URLs') ||
    rawMessage.includes('cannot be imported') ||
    rawMessage.includes('Could not resolve') ||
    rawMessage.includes('Could not reach') ||
    rawMessage.includes('returned status') ||
    rawMessage.includes('readable job webpage') ||
    rawMessage.includes('took too long to respond') ||
    rawMessage.includes('requires login or loads dynamically') ||
    rawMessage.includes('Too many redirects');

  return {
    status: isUserValidationError ? 400 : 500,
    body: {
      success: false,
      error: isUserValidationError ? rawMessage : fallbackMessage,
      ...(isDev && rawMessage ? { devDetails: rawMessage } : {})
    }
  };
}

// --------------------------------------------------------
// ROUTE 1: Local PDF / DOCX / TXT Resume Parser (Zero AI Billing)
// --------------------------------------------------------
const handleParseResume: express.RequestHandler = async (req, res) => {
  try {
    const { rawText, fileBase64, fileMimeType, fileName } = req.body || {};
    if (!rawText && !fileBase64) {
      return res.status(400).json({
        success: false,
        error: 'Please upload a CV file or paste your resume text.'
      });
    }

    const extractedText = await extractTextFromUploadedResume({
      rawText,
      fileBase64,
      fileMimeType,
      fileName
    });

    const parsedResume = parseResumeLocally(extractedText);
    return res.json({ success: true, data: parsedResume });
  } catch (error) {
    console.error('Error in parse-resume:', error);
    const { status, body } = buildSafeErrorResponse(
      error,
      'We could not parse your resume right now. Please try another file or paste your CV text.'
    );
    return res.status(status).json(body);
  }
};

app.post('/api/gemini/parse-resume', handleParseResume);
app.post('/api/parse-resume', handleParseResume);

// --------------------------------------------------------
// ROUTE 2: Deterministic ATS Tailoring, Cover Letter, STAR & Interview Prep (Zero AI Billing)
// --------------------------------------------------------
const handleTailorApplication: express.RequestHandler = async (req, res) => {
  try {
    const { masterProfile, jobDescription, jobTitle, companyName, customPrompt } = req.body || {};

    if (!masterProfile || !jobDescription) {
      return res.status(400).json({
        success: false,
        error: 'Both your Master Profile and a target job description are required.'
      });
    }

    const tailoredResult = tailorApplicationLocally({
      masterProfile,
      jobDescription,
      jobTitle,
      companyName,
      customPrompt
    });

    return res.json({ success: true, data: tailoredResult });
  } catch (error) {
    console.error('Error in tailor-application:', error);
    const { status, body } = buildSafeErrorResponse(
      error,
      'We could not tailor your application right now. Please try again shortly.'
    );
    return res.status(status).json(body);
  }
};

app.post('/api/gemini/tailor-application', handleTailorApplication);
app.post('/api/tailor-application', handleTailorApplication);

// --------------------------------------------------------
// ROUTE 3: Live Free Job Search APIs + Recruitment Agencies (Zero AI Billing)
// --------------------------------------------------------
const handleSearchMatchingJobs: express.RequestHandler = async (req, res) => {
  try {
    const { jobTitle, yearsOfExperience, location, skills, keywords } = req.body || {};
    const searchResults = await searchLiveJobsWithoutAiBilling({
      jobTitle,
      yearsOfExperience,
      location,
      skills,
      keywords
    });

    return res.json({ success: true, data: searchResults });
  } catch (error) {
    console.error('Error in search-matching-jobs:', error);
    const { status, body } = buildSafeErrorResponse(
      error,
      'We could not load live job matches right now. Please try again shortly.'
    );
    return res.status(status).json(body);
  }
};

app.post('/api/gemini/search-matching-jobs', handleSearchMatchingJobs);
app.post('/api/search-matching-jobs', handleSearchMatchingJobs);

// --------------------------------------------------------
// ROUTE 4: Safe Public Job Posting URL Importer (Zero AI Billing)
// --------------------------------------------------------
app.post('/api/import-job-url', async (req, res) => {
  try {
    const { url } = req.body || {};
    if (typeof url !== 'string' || !url.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Please paste a job posting URL to import.'
      });
    }

    const imported = await importJobFromPublicUrl(url);
    return res.json({ success: true, data: imported });
  } catch (error) {
    console.error('Error in import-job-url:', error);
    const { status, body } = buildSafeErrorResponse(
      error,
      'We could not import that job posting right now. Please copy and paste the job text directly.'
    );
    return res.status(status).json(body);
  }
});

// --------------------------------------------------------
// ROUTE 5: Real-Time ATS Re-Scoring Endpoint (Zero AI Billing)
// --------------------------------------------------------
app.post('/api/rescore-ats', (req, res) => {
  try {
    const { tailoredResume, jobDescription } = req.body || {};
    if (!tailoredResume || typeof jobDescription !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Resume data and job description are required to re-score ATS alignment.'
      });
    }

    const atsAnalysis = recalculateAtsAnalysisLocally(tailoredResume, jobDescription);
    return res.json({ success: true, data: atsAnalysis });
  } catch (error) {
    console.error('Error in rescore-ats:', error);
    const { status, body } = buildSafeErrorResponse(
      error,
      'Could not recalculate ATS score right now.'
    );
    return res.status(status).json(body);
  }
});

// --------------------------------------------------------
// ROUTE 6: Paystack Hosted Checkout & Payment Verification
// --------------------------------------------------------
app.get('/api/payments/paystack/config', (_req, res) => {
  return res.json({
    success: true,
    data: {
      configured: isPaystackSecretConfigured(),
      currency: getPaystackCurrency()
    }
  });
});

app.post('/api/payments/paystack/initialize', async (req, res) => {
  try {
    const { plan, email, uid } = req.body || {};

    if (!isValidPaidPlan(plan)) {
      return res.status(400).json({
        success: false,
        error: 'Please select either the Gold or Platinum plan to continue to Paystack.'
      });
    }

    if (typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Please sign in with your Google account so we can link your Paystack receipt.'
      });
    }

    const requestOrigin =
      req.get('origin') ||
      (req.get('x-forwarded-host')
        ? `${req.get('x-forwarded-proto') || 'https'}://${req.get('x-forwarded-host')}`
        : req.get('host')
        ? `${req.protocol}://${req.get('host')}`
        : undefined);

    const initialized = await initializePaystackCheckout({
      plan,
      email,
      uid: typeof uid === 'string' ? uid : undefined,
      originUrl: requestOrigin
    });

    return res.json({ success: true, data: initialized });
  } catch (error: any) {
    if (error?.code === 'PAYSTACK_NOT_CONFIGURED') {
      return res.status(503).json({
        success: false,
        code: 'PAYSTACK_NOT_CONFIGURED',
        error: error.message
      });
    }

    console.error('Error in paystack initialize:', error);
    const rawMsg = error instanceof Error ? error.message : '';
    const isKnownPaystackMsg =
      rawMsg.startsWith('Paystack checkout initialization failed:') ||
      rawMsg.includes('valid email address') ||
      rawMsg.includes('valid return URL');

    return res.status(isKnownPaystackMsg ? 400 : 500).json({
      success: false,
      error: isKnownPaystackMsg
        ? rawMsg
        : 'Could not connect to Paystack checkout right now. Please try again shortly.'
    });
  }
});

app.get('/api/payments/paystack/verify', async (req, res) => {
  try {
    const reference = typeof req.query.reference === 'string' ? req.query.reference : '';
    if (!reference.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Missing Paystack payment reference.'
      });
    }

    const verified = await verifyPaystackTransaction(reference);
    return res.json({ success: true, data: verified });
  } catch (error: any) {
    if (error?.code === 'PAYSTACK_NOT_CONFIGURED') {
      return res.status(503).json({
        success: false,
        code: 'PAYSTACK_NOT_CONFIGURED',
        error: error.message
      });
    }

    console.error('Error in paystack verify:', error);
    const rawMsg = error instanceof Error ? error.message : '';
    const isSafeMsg =
      rawMsg.startsWith('Paystack verification failed:') ||
      rawMsg.startsWith('Payment was not completed') ||
      rawMsg.includes('Invalid Paystack payment reference') ||
      rawMsg.includes('Payment amount did not match') ||
      rawMsg.includes('missing a valid ZapApply membership plan');

    return res.status(isSafeMsg ? 400 : 500).json({
      success: false,
      error: isSafeMsg
        ? rawMsg
        : 'We could not verify your Paystack payment right now. Please contact support with your receipt.'
    });
  }
});

// --------------------------------------------------------
// Start Express Server / Vite Integration
// --------------------------------------------------------
async function start() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false
      },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n  VITE v6.2.3  ready in 200 ms\n`);
    console.log(`  ➜  Local:   http://localhost:${PORT}/`);
    console.log(`  ➜  Network: http://0.0.0.0:${PORT}/`);
    console.log(`ZAP Apply server running (zero-billing local engine) on http://localhost:${PORT}`);
  });

  server.on('error', (err: any) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${PORT} is already in use.`);
      process.exit(1);
    }
  });
}

start();
