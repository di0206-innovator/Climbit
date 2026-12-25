import { test, expect, type Page, type Request } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const ANSWERS = {
  role: 'professional',
  livingStyle: 'independent',
  commuteMode: 'personal_vehicle',
  dietPattern: 'flexitarian',
  deliveryFrequency: 'weekly',
  travelFrequency: 'occasionally',
  acUsageProxy: 'medium',
  electricityUsageProxy: 'medium',
};

/** Stands in for the AI server actions, which need an API key. Returns the request bodies. */
async function mockAction(page: Page, result: unknown) {
  const bodies: string[] = [];
  await page.route('**/dashboard', (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    bodies.push(route.request().postData() ?? '');
    return route.fulfill({
      contentType: 'text/x-component',
      body: `0:{"a":"$@1","f":"","b":"development"}\n1:${JSON.stringify(result)}\n`,
    });
  });
  return bodies;
}

const saveAnswers = (page: Page) =>
  page.addInitScript((answers) => localStorage.setItem('climbit_answers', JSON.stringify(answers)), ANSWERS);

test.describe('Climbit E2E User Flow', () => {
  
  test('should go from landing page to onboarding, complete it, and verify dashboard calculations', async ({ page }) => {
    // Listen for browser logs and errors
    page.on('console', msg => console.log(`BROWSER LOG [${msg.type()}]:`, msg.text()));
    page.on('pageerror', err => console.error('BROWSER ERROR:', err.message));

    // 1. Visit Landing Page
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    
    // Check heading
    const title = page.locator('h1');
    await expect(title).toContainText('Stop guessing. Take the single best climate action next.');
    
    // 2. Click CTA to start Onboarding
    const getStartedBtn = page.locator('#start-onboarding-hero');
    await getStartedBtn.click();
    await expect(page).toHaveURL(/\/onboarding/);
    
    // The page focuses the first option once React has hydrated
    await expect(page.locator('#opt-role-student')).toBeFocused();

    // 3. Complete Onboarding Form (8 Questions)
    // Q1: Role -> Student
    const roleOpt = page.locator('#opt-role-student');
    await expect(roleOpt).toBeVisible();
    await roleOpt.click();

    // Q2: Living Style -> Hostel
    const livingOpt = page.locator('#opt-livingStyle-hostel');
    await expect(livingOpt).toBeVisible();
    await livingOpt.click();

    // Q3: Commute Mode -> Walk/Cycle
    const commuteOpt = page.locator('#opt-commuteMode-walk_cycle');
    await expect(commuteOpt).toBeVisible();
    await commuteOpt.click();

    // Q4: Diet -> Vegan
    const dietOpt = page.locator('#opt-dietPattern-vegan');
    await expect(dietOpt).toBeVisible();
    await dietOpt.click();

    // Q5: Delivery -> Rarely
    const deliveryOpt = page.locator('#opt-deliveryFrequency-rarely');
    await expect(deliveryOpt).toBeVisible();
    await deliveryOpt.click();

    // Q6: Travel -> Rarely
    const travelOpt = page.locator('#opt-travelFrequency-rarely');
    await expect(travelOpt).toBeVisible();
    await travelOpt.click();

    // Q7: AC -> None
    const acOpt = page.locator('#opt-acUsageProxy-none');
    await expect(acOpt).toBeVisible();
    await acOpt.click();

    // Q8: Electricity -> Low
    const electricityOpt = page.locator('#opt-electricityUsageProxy-low');
    await expect(electricityOpt).toBeVisible();
    await electricityOpt.click();

    // Review screen: change one answer and come back
    await expect(page.getByRole('heading', { name: 'Review your answers' })).toBeVisible();
    await page.getByRole('button', { name: /Change answer: Which option best describes your daily diet/ }).click();
    await page.locator('#opt-dietPattern-vegetarian').click();
    await expect(page.getByRole('heading', { name: 'Review your answers' })).toBeVisible();
    await expect(page.getByText('Vegetarian')).toBeVisible();
    await page.locator('#onboarding-submit-btn').click();

    // 4. Verification on Results Dashboard
    // It should have navigated to /dashboard
    await page.waitForURL(/\/dashboard/, { timeout: 15000, waitUntil: 'domcontentloaded' });
    
    // Verify Monthly Total heading exists
    const monthlyEmissions = page.locator('span:has-text("kg CO₂ / month")').locator('xpath=..');
    await expect(monthlyEmissions).toBeVisible();
    await expect(monthlyEmissions).toContainText('162'); // 132 for a vegan, plus 30 for the changed diet answer

    // Verify Persona is rendered
    await expect(page.locator('text=Persona: The Green Guardian')).toBeVisible();

    // Verify Hero Action Card is visible
    await expect(page.locator('#hero-recommendation-card')).toBeVisible();

    // Verify Challenge quest board is present
    await expect(page.locator('#challenge-board-card')).toBeVisible();

    // 5. Verify Habit Simulator interaction
    // Click simulator check boxes to toggle recommendation actions and verify calculations adjust
    const simulatorCard = page.locator('#habit-simulator-card');
    await expect(simulatorCard).toBeVisible();
    
    const footprintNow = () => simulatorCard.getByText(/^\d+ kg CO₂ \(-\d+ kg\)$/).textContent();
    const before = await footprintNow();
    await simulatorCard.getByRole('checkbox').nth(1).check();
    await expect.poll(footprintNow).not.toBe(before);

    // Signed-out users get an explanation instead of an endless loading message
    await expect(page.getByText('Why this action?')).toBeVisible();

    // Toggle the first milestone week box
    const milestoneBox = page.locator('#milestone-week-1');
    await expect(milestoneBox).toBeVisible();
    await milestoneBox.click();
    await expect(page.locator('#challenge-board-card')).toContainText('1/4');

    // 5.5. Verify History Tab & Manual logging
    const historyTab = page.locator('#tab-history-btn');
    await expect(historyTab).toBeVisible();
    await historyTab.click();

    // Verify History Chart wrapper is visible
    const historyChart = page.locator('#history-chart-wrapper');
    await expect(historyChart).toBeVisible();

    // Click Log Entry to open modal
    const logEntryBtn = page.locator('#log-entry-btn');
    await expect(logEntryBtn).toBeVisible();
    await logEntryBtn.click();

    // Verify modal is open
    const modalTitle = page.locator('#modal-title');
    await expect(modalTitle).toBeVisible();
    await expect(modalTitle).toContainText('Log Monthly Footprint');

    // Focus stays inside the dialog
    await expect(page.getByRole('button', { name: 'Close modal' })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByRole('button', { name: 'Calculate & Log' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Close modal' })).toBeFocused();

    // Arrow keys move within a group; log a different month with a different commute
    await page.getByRole('radio', { name: 'Walk/Bike' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('radio', { name: 'Transit' })).toBeFocused();
    await expect(page.getByRole('radio', { name: 'Transit' })).toBeChecked();
    await expect(page.locator('#log-replace-note')).toBeVisible();
    await page.locator('#log-month').selectOption({ index: 1 });
    await expect(page.locator('#log-replace-note')).toBeHidden();

    // Click Calculate & Log
    const calculateBtn = page.locator('button:has-text("Calculate & Log")');
    await calculateBtn.click();

    // Modal should close, back to history
    await expect(modalTitle).not.toBeVisible();
    await expect(page.getByText('197 kg', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Delete entry for/ })).toHaveCount(2);

    // 6. Navigate to share page and verify share card matches inputs
    const shareBtn = page.locator('#go-share-btn');
    await shareBtn.click();
    await page.waitForURL(/\/share/, { waitUntil: 'domcontentloaded' });
    
    await expect(page.locator('h1')).toContainText('Your Shareable Impact Card');
    await expect(page.locator('#share-card-container')).toBeVisible();
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#download-png-btn').click()]);
    expect(download.suggestedFilename()).toBe('climbit-the-green-guardian.png');
  });

  test('share page works without saved answers', async ({ page }) => {
    await page.goto('/share?persona=Test%20Persona&topAction=Take%20the%20train');
    await expect(page.locator('#share-caption-textarea')).toHaveValue(/Test Persona[\s\S]*Take the train/);
    await expect(page.locator('#copy-caption-btn')).toBeEnabled();
  });

  test('voice logging can be stopped, and the result saved', async ({ page }) => {
    await page.addInitScript((answers) => {
      localStorage.setItem('climbit_answers', JSON.stringify(answers));
      class FakeRecognition {
        onstart?: () => void;
        onend?: () => void;
        onresult?: (event: unknown) => void;
        start() { this.onstart?.(); }
        stop() {
          this.onresult?.({ results: [[{ transcript: 'I drove 20 miles' }]] });
          this.onend?.();
        }
        abort() {}
      }
      Object.assign(window, { SpeechRecognition: FakeRecognition });
    }, ANSWERS);
    await mockAction(page, { ok: true, data: { extractedText: 'Drove 20 miles', inferredCarbonImpact: 8, category: 'Transport', confidence: 0.9 } });
    await page.goto('/dashboard');
    await page.getByRole('button', { name: 'Log an action with your voice' }).click();
    await page.getByRole('button', { name: 'Stop recording' }).click();
    await expect(page.getByRole('button', { name: 'Log an action with your voice' })).toBeVisible();

    await page.locator('#save-activity-btn').click();
    await expect(page.locator('#activity-month-total')).toHaveText('8 kg CO₂');
    await page.reload();
    await expect(page.locator('#activity-month-total')).toHaveText('8 kg CO₂');
  });

  test('image upload sends a JPEG and explains an unreadable photo', async ({ page }) => {
    await saveAnswers(page);
    const bodies = await mockAction(page, { ok: false, error: 'unreadable' });
    await page.goto('/dashboard');
    const input = page.getByLabel('Upload image of bill or receipt');
    await input.setInputFiles('public/dashboard.png');
    await expect(page.getByText("We couldn't find an activity or purchase")).toBeVisible();
    // Clerk sends its own action in development, so count only JPEG uploads
    const uploads = () => bodies.filter((body) => body.includes('/9j/')).length;
    expect(uploads()).toBe(1);
    await expect(page.locator('#save-activity-btn')).toBeHidden();

    await input.setInputFiles({ name: 'x.heic', mimeType: 'image/heic', buffer: Buffer.from('nope') });
    await expect(page.getByText("This image can't be opened")).toBeVisible();
    expect(uploads()).toBe(1);
  });

  test('cancelling an analysis ignores its late reply', async ({ page }) => {
    await saveAnswers(page);
    const isUpload = (r: Request) => !!r.postData()?.includes('/9j/');
    let release = () => {};
    const held = new Promise<void>((resolve) => { release = resolve; });
    await page.route('**/dashboard', async (route) => {
      if (!isUpload(route.request())) return route.fallback();
      await held;
      return route.fulfill({
        contentType: 'text/x-component',
        body: '0:{"a":"$@1","f":"","b":"development"}\n1:{"ok":false,"error":"failed"}\n',
      });
    });
    await page.goto('/dashboard');
    const request = page.waitForRequest(isUpload);
    await page.getByLabel('Upload image of bill or receipt').setInputFiles('public/dashboard.png');
    await request;
    await page.getByRole('button', { name: 'Cancel' }).click();
    const response = page.waitForResponse((r) => isUpload(r.request()));
    release();
    await response;
    await expect(page.getByLabel('Upload image of bill or receipt')).toBeEnabled();
    await expect(page.getByText("We couldn't analyze that")).toHaveCount(0);
  });

  test('objection offers an alternative when signed out, and sprint weeks can be done in any order', async ({ page }) => {
    await saveAnswers(page);
    await page.goto('/dashboard');
    await page.getByRole('button', { name: /give me an alternative/ }).click();
    await expect(page.getByText(/Alternative Action:/)).toBeVisible();
    await page.locator('#milestone-week-2').click();
    await expect(page.locator('#milestone-week-1')).toContainText('Active');
  });

  test('has navigation on a phone and no hydration errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => /hydrat|did not match/i.test(m.text()) && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width: 375, height: 800 });
    await saveAnswers(page);
    await page.goto('/dashboard');
    await expect(page.locator('#challenge-board-card')).toBeVisible();
    await page.reload(); // now with a persisted store
    await expect(page.locator('#challenge-board-card')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    await page.getByRole('link', { name: 'Methodology' }).click();
    await expect(page).toHaveURL(/insights/);
    expect(errors).toEqual([]);
  });

  for (const path of ['/', '/onboarding', '/dashboard', '/share', '/insights']) {
    test(`has no accessibility violations on ${path}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.addInitScript((answers) => localStorage.setItem('climbit_answers', JSON.stringify(answers)), ANSWERS);
      await page.goto(path);
      if (path === '/dashboard') await expect(page.locator('#challenge-board-card')).toBeVisible();
      await expect(page).toHaveTitle(/Climbit/);
      await expect(page.locator('h1').first()).toBeAttached();
      // Let entrance fades finish: half-transparent text fails contrast checks
      await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));

      const { violations } = await new AxeBuilder({ page })
        .exclude('[class^="cl-internal"]') // Clerk's popup, shown in development without API keys
        .analyze();
      expect(violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).slice(0, 40).join(' | ')}`)).toEqual([]);
    });
  }
});
