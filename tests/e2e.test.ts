import { test, expect } from '@playwright/test';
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
    await page.locator('#opt-dietPattern-vegan').click();
    await expect(page.getByRole('heading', { name: 'Review your answers' })).toBeVisible();
    await page.locator('#onboarding-submit-btn').click();

    // 4. Verification on Results Dashboard
    // It should have navigated to /dashboard
    await page.waitForURL(/\/dashboard/, { timeout: 15000, waitUntil: 'domcontentloaded' });
    
    // Verify Monthly Total heading exists
    const monthlyEmissions = page.locator('span:has-text("kg CO₂ / month")').locator('xpath=..');
    await expect(monthlyEmissions).toBeVisible();
    await expect(monthlyEmissions).toContainText('132'); // Expected monthly total for low impact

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
    
    const firstAction = simulatorCard.getByRole('checkbox').nth(1);
    await firstAction.check();
    await expect(firstAction).toBeChecked();

    // Signed-out users get an explanation instead of an endless loading message
    await expect(page.getByText('Why this action?')).toBeVisible();

    // Toggle the first milestone week box
    const milestoneBox = page.locator('#milestone-week-1');
    await expect(milestoneBox).toBeVisible();
    await milestoneBox.click();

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

    // Click Calculate & Log
    const calculateBtn = page.locator('button:has-text("Calculate & Log")');
    await calculateBtn.click();

    // Modal should close, back to history
    await expect(modalTitle).not.toBeVisible();

    // 6. Navigate to share page and verify share card matches inputs
    const shareBtn = page.locator('#go-share-btn');
    await shareBtn.click();
    await page.waitForURL(/\/share/, { waitUntil: 'domcontentloaded' });
    
    await expect(page.locator('h1')).toContainText('Your Shareable Impact Card');
    await expect(page.locator('#share-card-container')).toBeVisible();
    await expect(page.locator('#download-png-btn')).toBeVisible();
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
    // Stand in for the AI server action, which needs an API key
    const result = { extractedText: 'Drove 20 miles', inferredCarbonImpact: 8, category: 'Transport', confidence: 0.9 };
    await page.route('**/dashboard', (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({
            contentType: 'text/x-component',
            body: `0:{"a":"$@1","f":"","b":"development"}\n1:${JSON.stringify(result)}\n`,
          })
        : route.fallback(),
    );
    await page.goto('/dashboard');
    await page.getByRole('button', { name: 'Log an action with your voice' }).click();
    await page.getByRole('button', { name: 'Stop recording' }).click();
    await expect(page.getByRole('button', { name: 'Log an action with your voice' })).toBeVisible();

    await page.locator('#save-activity-btn').click();
    await expect(page.locator('#activity-month-total')).toHaveText('8 kg CO₂');
    await page.reload();
    await expect(page.locator('#activity-month-total')).toHaveText('8 kg CO₂');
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
