import { expect, test, testCase } from '../../../src/fixtures';

test.describe('Access by role', () => {
  test.describe('as a guest', () => {
    test.use({ role: 'guest' });

    test(
      'should redirect to the login page when a guest opens my account',
      { tag: ['@regression'], annotation: testCase('AUTH-08') },
      async ({ accountPage, loginPage, page }) => {
        await accountPage.open();

        await expect(page).toHaveURL(/\/auth\/login$/);
        await expect(loginPage.heading).toBeVisible();
      },
    );
  });

  test.describe('as an admin', () => {
    test.use({ role: 'admin' });

    test(
      'should show the admin dashboard when an admin opens it',
      { tag: ['@smoke'], annotation: testCase('AUTH-09') },
      async ({ adminDashboardPage, page }) => {
        await adminDashboardPage.open();

        // Heading first: the URL is /admin/dashboard from the start, until the guard decides.
        await expect(adminDashboardPage.heading).toHaveText('Sales over the years');
        await expect(page).toHaveURL(/\/admin\/dashboard$/);
      },
    );
  });

  test.describe('as a customer', () => {
    test(
      'should redirect to the login page when a customer opens the admin dashboard',
      { tag: ['@regression'], annotation: testCase('AUTH-10') },
      async ({ adminDashboardPage, loginPage, page }) => {
        await adminDashboardPage.open();

        await expect(page).toHaveURL(/\/auth\/login$/);
        await expect(loginPage.heading).toBeVisible();
        // Still signed in: the page was denied because of the role, not because of a missing session.
        await expect(loginPage.header.userMenu).toBeVisible();
      },
    );
  });
});
