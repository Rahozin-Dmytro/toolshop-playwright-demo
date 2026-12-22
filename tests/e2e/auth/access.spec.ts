import { expect, knownBug, test, testCase } from '../../../src/fixtures';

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
      'should keep a customer off the admin dashboard when they open it',
      { tag: ['@regression'], annotation: testCase('AUTH-10') },
      async ({ adminDashboardPage, page }) => {
        await adminDashboardPage.open();

        // The URL is /admin/dashboard from the start: it changes only once the guard has refused the customer.
        await expect(page).not.toHaveURL(/\/admin\/dashboard$/);
        // Still signed in: the page was refused because of the role, not because of a missing session.
        await expect(adminDashboardPage.header.userMenu).toBeVisible();
      },
    );

    test(
      'should show the login page and the guest header when the customer signs out',
      { tag: ['@regression'], annotation: testCase('AUTH-12') },
      async ({ accountPage, loginPage, page }) => {
        await accountPage.open();
        await expect(accountPage.heading).toHaveText('My account');

        // Safe with the seeded customer: the session token belongs to this test only.
        await accountPage.header.signOut();

        await expect(page).toHaveURL(/\/auth\/login$/);
        await expect(loginPage.heading).toBeVisible();
        await expect(loginPage.header.signInLink).toBeVisible();
        await expect(loginPage.header.userMenu).toBeHidden();
      },
    );

    test.fixme(
      'should not show the login form when a signed-in customer opens the admin dashboard',
      { tag: ['@regression'], annotation: [testCase('AUTH-11'), knownBug('TS-022')] },
      async ({ adminDashboardPage, page }) => {
        await adminDashboardPage.open();

        // Anchor: the guard has refused the customer (AUTH-10).
        await expect(page).not.toHaveURL(/\/admin\/dashboard$/);
        // A signed-in customer gets their own page or an access-denied page, not the sign-in form.
        await expect(page).not.toHaveURL(/\/auth\/login$/);
      },
    );
  });
});
