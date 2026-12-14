import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

// Captures the real frontend using synthetic API fixtures. No mail or live account is used.
const output = 'docs/screenshots';
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  reducedMotion: 'reduce',
});
const page = await context.newPage();
page.setDefaultTimeout(30_000);
const screens = [];
let authenticated = false;
let purpose = 'signup';
const user = {
  id: 1, email: 'sam@example.test', first_name: 'Sam', last_name: 'Demo',
  email_verified: true, login_email_code_enabled: true,
};
let profile = {
  user_id: 1, headline: '', location: '', about: '', portfolio_url: '', github_url: '', updated_at: null,
};
let cv = null;
const samplePdf = Buffer.from('%PDF-1.4\n% Synthetic documentation fixture\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n');
function challenge() {
  return {
    id: '11111111-1111-4111-8111-111111111111', purpose, email: user.email,
    expires_at: new Date(Date.now() + 30 * 60_000).toISOString(),
    resend_after: new Date(Date.now() + 60_000).toISOString(),
  };
}
async function capture(name, description) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${output}/${name}.png`, fullPage: true, animations: 'disabled' });
  screens.push({ file: `${name}.png`, description });
}
try {
  await page.route('**/api/v1/**', async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path.endsWith('/auth/csrf/')) return route.fulfill({ json: { csrfToken: 'documentation-token' } });
    if (path.endsWith('/auth/register/')) {
      purpose = 'signup';
      return route.fulfill({ status: 201, json: { verification: challenge() } });
    }
    if (path.endsWith('/auth/login/')) {
      purpose = 'login';
      return route.fulfill({ status: 202, json: { verification: challenge() } });
    }
    if (path.endsWith('/auth/verify-email/')) {
      const data = request.postDataJSON();
      assert.equal(data.code, '012345');
      if (purpose === 'login') authenticated = true;
      return route.fulfill({ json: {
        verified: true, purpose,
        ...(purpose === 'login' ? { user, csrfToken: 'documentation-token' } : {}),
      } });
    }
    if (path.endsWith('/accounts/me/')) return route.fulfill(authenticated
      ? { json: { user } }
      : { status: 403, json: { detail: 'Authentication required.' } });
    if (path.endsWith('/applicants/me/')) {
      if (request.method() === 'PATCH') profile = {
        ...profile, ...request.postDataJSON(), updated_at: '2026-12-14T12:00:00Z',
      };
      return route.fulfill({ json: { profile } });
    }
    if (path.endsWith('/applicants/me/cv/')) {
      if (request.method() === 'PUT') {
        cv = {
          id: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', filename: 'Example CV.pdf',
          size: samplePdf.length, uploaded_at: '2026-12-14T12:00:00Z',
        };
        return route.fulfill({ status: 201, json: { user_id: 1, cv } });
      }
      return route.fulfill({ json: { user_id: 1, cv } });
    }
    throw new Error(`Unexpected documentation fixture request: ${request.method()} ${path}`);
  });
  await page.goto('http://127.0.0.1:3000');
  await page.getByRole('heading', { name: 'Welcome back', exact: true }).waitFor();
  await capture('01-sign-in', 'Sign-in screen.');

  await page.getByRole('button', { name: 'Create an account', exact: true }).click();
  await page.getByLabel('First name', { exact: false }).fill('Sam');
  await page.getByLabel('Last name', { exact: false }).fill('Demo');
  await page.getByLabel('Email address', { exact: true }).fill(user.email);
  await capture('02-registration', 'Registration form with synthetic name and email.');
  await page.getByLabel('Password', { exact: true }).fill('All seasons and cities 2026');
  await page.getByRole('button', { name: /Request signup code/ }).click();
  await page.getByLabel('Email code', { exact: true }).waitFor();
  await capture('03-email-code', 'Email-code entry screen backed by the documentation fixture.');
  await page.getByLabel('Email code', { exact: true }).fill('012345');
  await page.getByRole('button', { name: 'Confirm code', exact: true }).click();
  await page.getByRole('heading', { name: 'Welcome back', exact: true }).waitFor();

  await page.getByLabel('Email address', { exact: true }).fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill('All seasons and cities 2026');
  await page.getByRole('button', { name: /^Sign in/ }).click();
  await page.getByLabel('Email code', { exact: true }).fill('012345');
  await page.getByRole('button', { name: 'Confirm code', exact: true }).click();
  await page.getByRole('button', { name: 'View private applicant profile', exact: true }).waitFor();
  await capture('04-account', 'Verified demo account and navigation controls.');

  await page.getByRole('button', { name: 'View private applicant profile', exact: true }).click();
  await page.getByRole('button', { name: 'Edit profile', exact: true }).click();
  await page.getByLabel(/^Headline/).fill('Software developer');
  await page.getByLabel(/^Location/).fill('Cairo, Egypt');
  await page.getByLabel(/^About you/).fill('Building useful software with clear interfaces and tested workflows.');
  await page.getByLabel(/^Portfolio URL/).fill('https://example.test/portfolio');
  await page.getByLabel(/^GitHub URL/).fill('https://github.com/synthetic-example');
  await capture('05-profile-editor', 'Editing optional profile fields using synthetic data.');
  await page.getByRole('button', { name: 'Save profile', exact: true }).click();
  await page.getByRole('button', { name: 'Edit profile', exact: true }).waitFor();
  await page.getByText('Software developer', { exact: true }).waitFor();
  assert.equal(profile.headline, 'Software developer');
  await capture('06-profile', 'Saved private profile rendered from fixture responses.');

  await page.getByRole('button', { name: 'Back to account', exact: true }).click();
  await page.getByRole('button', { name: 'Manage private CV', exact: true }).click();
  await page.getByLabel('Choose a PDF', { exact: true }).setInputFiles({
    name: 'Example CV.pdf', mimeType: 'application/pdf', buffer: samplePdf,
  });
  await page.getByText(/Selected: Example CV.pdf/).waitFor();
  await capture('07-cv-selection', 'Choosing a synthetic sample PDF in the actual CV interface.');
  await page.getByRole('button', { name: 'Upload CV', exact: true }).click();
  await page.getByRole('button', { name: 'Download CV', exact: true }).waitFor();
  await page.getByText('Example CV.pdf', { exact: true }).waitFor();
  await capture('08-private-cv', 'CV controls after the fixture acknowledges the upload.');

  await page.getByRole('button', { name: 'Back to account', exact: true }).click();
  await page.getByRole('button', { name: 'Disable login email codes', exact: true }).click();
  await page.getByLabel('Current password', { exact: true }).waitFor();
  await capture('09-security', 'Password-confirmation form for changing login email codes.');
  await writeFile(`${output}/capture-manifest.json`, JSON.stringify({
    capturedFrom: process.env.GITHUB_SHA || 'local checkout',
    interface: 'Unmodified Open Career frontend',
    data: 'Synthetic API fixtures; no live account, email delivery or backend integration test',
    screens,
  }, null, 2) + '\n');
} finally {
  await browser.close();
}
