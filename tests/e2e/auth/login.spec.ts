import { env } from '../../../src/config/env';
import { buildUser } from '../../../src/data/user';
import { expect, test, testCase } from '../../../src/fixtures';

const INVALID_CREDENTIALS = 'Invalid email or password';
const ACCOUNT_LOCKED = 'Account locked, too many failed attempts. Please contact the administrator.';

test.describe('Login', () => {
  test.use({ role: 'guest' });

  test.beforeEach(async ({ loginPage }) => {
    await loginPage.open();
  });

  test(
    'should open my account when customer credentials are valid',
    { tag: ['@smoke'], annotation: testCase('AUTH-01') },
    async ({ loginPage, accountPage, page }) => {
      await loginPage.login(env.users.customer);

      await expect(page).toHaveURL(/\/account$/);
      await expect(accountPage.heading).toHaveText('My account');
    },
  );

  test(
    'should open the admin dashboard when admin credentials are valid',
    { tag: ['@regression'], annotation: testCase('AUTH-02') },
    async ({ loginPage, adminDashboardPage, page }) => {
      await loginPage.login(env.users.admin);

      await expect(page).toHaveURL(/\/admin\/dashboard$/);
      await expect(adminDashboardPage.heading).toHaveText('Sales over the years');
    },
  );

  // Client-side validation: the form is not sent to the API.
  const validationCases = [
    {
      id: 'AUTH-03',
      title: 'should show both required messages when the form is submitted empty',
      credentials: { email: '', password: '' },
      errors: ['Email is required', 'Password is required'],
    },
    {
      id: 'AUTH-04',
      title: 'should show only the email format message when the email is invalid',
      credentials: { email: 'not-an-email', password: buildUser().password },
      errors: ['Email format is invalid'],
    },
  ];

  for (const { id, title, credentials, errors } of validationCases) {
    test(title, { tag: ['@regression'], annotation: testCase(id) }, async ({ loginPage }) => {
      await loginPage.login(credentials);

      await expect(loginPage.fieldErrors).toHaveText(errors);
    });
  }

  test(
    'should show the invalid credentials error when the email is not registered',
    { tag: ['@regression'], annotation: testCase('AUTH-05') },
    async ({ loginPage }) => {
      const { email, password } = buildUser();

      await loginPage.login({ email, password });

      await expect(loginPage.loginError).toHaveText(INVALID_CREDENTIALS);
    },
  );

  // Wrong passwords only for createdUser: 3 failures lock an account, and the seeded ones are shared by every worker.
  test(
    'should show the invalid credentials error when the password is wrong',
    { tag: ['@regression'], annotation: testCase('AUTH-06') },
    async ({ loginPage, createdUser }) => {
      await loginPage.login({ email: createdUser.email, password: `${createdUser.password}-wrong` });

      await expect(loginPage.loginError).toHaveText(INVALID_CREDENTIALS);
    },
  );

  test(
    'should reject the correct password when the account is locked after 3 wrong ones',
    { tag: ['@regression'], annotation: testCase('AUTH-07') },
    async ({ loginPage, createdUser }) => {
      await test.step('Fail to sign in 3 times', async () => {
        const wrongPassword = { email: createdUser.email, password: `${createdUser.password}-wrong` };
        // Every failure shows the same text, so each attempt is confirmed by its API response.
        const statuses = [
          (await loginPage.loginAndWaitForResponse(wrongPassword)).status(),
          (await loginPage.loginAndWaitForResponse(wrongPassword)).status(),
          (await loginPage.loginAndWaitForResponse(wrongPassword)).status(),
        ];
        expect(statuses).toEqual([401, 401, 401]);
      });

      await test.step('Sign in with the correct password', async () => {
        await loginPage.login(createdUser);

        await expect(loginPage.loginError).toHaveText(ACCOUNT_LOCKED);
      });
    },
  );
});
