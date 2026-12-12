import { buildRegistration, VIENNA_ADDRESS } from '../../../src/data/registration';
import { dateYearsAgo } from '../../../src/data/dates';
import { uniqueId } from '../../../src/data/unique';
import { expect, knownBug, test, testCase } from '../../../src/fixtures';

const DUPLICATE_EMAIL = 'A customer with this email address already exists.';
const TOO_YOUNG = 'Customer must be 18 years old.';
const TOO_OLD = 'Customer must be younger than 75 years old.';

test.describe('Registration', () => {
  test.use({ role: 'guest' });

  test.beforeEach(async ({ registerPage }) => {
    await registerPage.open();
    await expect(registerPage.heading).toBeVisible();
  });

  test(
    'should let the customer sign in when the registration form is valid',
    { tag: ['@smoke'], annotation: testCase('REG-01') },
    async ({ registerPage, loginPage, accountPage, page, cleanup }) => {
      const form = buildRegistration();

      await test.step('Register with valid data', async () => {
        cleanup.user(form.email);
        const response = await registerPage.registerAndWaitForResponse(form);
        expect(response.status()).toBe(201);
        await expect(page).toHaveURL(/\/auth\/login$/);
        await expect(loginPage.heading).toBeVisible();
      });

      await test.step('Sign in with the new account', async () => {
        await loginPage.login(form);
        await expect(page).toHaveURL(/\/account$/);
        await expect(accountPage.heading).toHaveText('My account');
      });
    },
  );

  test(
    'should show a required message for every field when the empty form is submitted',
    { tag: ['@regression'], annotation: testCase('REG-02') },
    async ({ registerPage }) => {
      await registerPage.submit();

      await expect(registerPage.fieldErrors).toHaveText([
        'First name is required',
        'Last name is required',
        /Date of Birth is required/,
        'Country is required',
        'Postcode is required',
        'House number is required',
        'Street is required',
        'City is required',
        'State is required',
        'Phone is required.',
        'Email is required',
        /Password is required/,
      ]);
    },
  );

  // Client-side validation: the valid rest of the form proves that only the changed field is reported.
  const validationCases = [
    {
      id: 'REG-03',
      title: 'should show only the email format message when the email is invalid',
      overrides: { email: 'not-an-email' },
      message: 'Email format is invalid',
    },
    {
      id: 'REG-04',
      title: 'should show only the phone format message when the phone has letters',
      overrides: { phone: 'abc-xyz' },
      message: 'Only numbers are allowed.',
    },
    {
      id: 'REG-05',
      title: 'should show only the date format message when the date of birth is not YYYY-MM-DD',
      overrides: { dob: '1990/05/15' },
      message: 'Please enter a valid date in YYYY-MM-DD format.',
    },
    {
      id: 'REG-30',
      title: 'should show only the date format message when the date of birth does not exist',
      overrides: { dob: '1990-02-31' },
      message: 'Please enter a valid date in YYYY-MM-DD format.',
    },
    {
      id: 'REG-31',
      title: 'should show only the phone format message when the phone starts with a plus',
      overrides: { phone: '+380501234567' },
      message: 'Only numbers are allowed.',
    },
  ];

  for (const { id, title, overrides, message } of validationCases) {
    test(title, { tag: ['@regression'], annotation: testCase(id) }, async ({ registerPage, cleanup }) => {
      const form = buildRegistration(overrides);
      // The rest of the form is valid: if the client check ever stops blocking it, the account must not leak.
      cleanup.user(form.email);
      await registerPage.fillForm(form);
      await registerPage.submit();

      await expect(registerPage.fieldErrors).toHaveText([message]);
    });
  }

  test(
    'should show the duplicate email message when the email is already registered',
    { tag: ['@regression'], annotation: testCase('REG-06') },
    async ({ registerPage, createdUser, page }) => {
      // No cleanup.user: the email is unique in the database, and createdUser deletes the only account with it.
      await registerPage.registerAndWaitForResponse(buildRegistration({ email: createdUser.email }));

      await expect(registerPage.registerError).toHaveText(DUPLICATE_EMAIL);
      await expect(page).toHaveURL(/\/auth\/register$/);
    },
  );

  test(
    'should reject the customer when they are younger than 18',
    { tag: ['@regression'], annotation: testCase('REG-07') },
    async ({ registerPage, page, cleanup }) => {
      // 18 years ago tomorrow: the customer turns 18 the day after today.
      const form = buildRegistration({ dob: dateYearsAgo(18, 1) });
      cleanup.user(form.email);
      await registerPage.registerAndWaitForResponse(form);

      await expect(registerPage.registerError).toHaveText(TOO_YOUNG);
      await expect(page).toHaveURL(/\/auth\/register$/);
    },
  );

  test(
    'should show the duplicate email message when the email differs only in case',
    { tag: ['@regression'], annotation: testCase('REG-32') },
    async ({ registerPage, createdUser, page, cleanup }) => {
      const form = buildRegistration({ email: createdUser.email.toUpperCase() });
      // Matches the upper-case email exactly, so only an account this test created (if the check regresses) is deleted.
      cleanup.user(form.email);
      await registerPage.registerAndWaitForResponse(form);

      await expect(registerPage.registerError).toHaveText(DUPLICATE_EMAIL);
      await expect(page).toHaveURL(/\/auth\/register$/);
    },
  );

  const acceptedCases = [
    {
      id: 'REG-16',
      title: 'should register the customer when they turned 18 yesterday',
      overrides: () => ({ dob: dateYearsAgo(18, -1) }),
    },
    {
      id: 'REG-17',
      title: 'should register the customer when they are one day short of 75',
      overrides: () => ({ dob: dateYearsAgo(75, 1) }),
    },
    {
      id: 'REG-18',
      title: 'should register the customer when the password has exactly 8 characters',
      overrides: () => ({ password: `Qa1!${uniqueId().slice(0, 4)}` }),
    },
    {
      id: 'REG-19',
      title: 'should register the customer when the first name has 40 characters',
      overrides: () => ({ firstName: 'a'.repeat(40) }),
    },
    {
      id: 'REG-20',
      title: 'should register the customer when the last name has 20 characters',
      overrides: () => ({ lastName: 'b'.repeat(20) }),
    },
    {
      id: 'REG-21',
      title: 'should register the customer when the phone has 24 digits',
      overrides: () => ({ phone: '1'.repeat(24) }),
    },
  ];

  for (const { id, title, overrides } of acceptedCases) {
    test(
      title,
      { tag: ['@regression'], annotation: testCase(id) },
      async ({ registerPage, loginPage, page, cleanup }) => {
        const form = buildRegistration(overrides());
        cleanup.user(form.email);
        const response = await registerPage.registerAndWaitForResponse(form);

        expect(response.status()).toBe(201);
        await expect(page).toHaveURL(/\/auth\/login$/);
        await expect(loginPage.heading).toBeVisible();
      },
    );
  }

  const tooLongCases = [
    {
      id: 'REG-22',
      title: 'should reject the first name when it has 41 characters',
      overrides: { firstName: 'a'.repeat(41) },
      message: 'The first name field must not be greater than 40 characters.',
    },
    {
      id: 'REG-23',
      title: 'should reject the last name when it has 21 characters',
      overrides: { lastName: 'b'.repeat(21) },
      message: 'The last name field must not be greater than 20 characters.',
    },
    {
      id: 'REG-24',
      title: 'should reject the phone when it has 25 digits',
      overrides: { phone: '1'.repeat(25) },
      message: 'The phone field must not be greater than 24 characters.',
    },
  ];

  for (const { id, title, overrides, message } of tooLongCases) {
    test(
      title,
      { tag: ['@regression'], annotation: testCase(id) },
      async ({ registerPage, page, cleanup }) => {
        const form = buildRegistration(overrides);
        // An account must not leak if the limit is ever lost.
        cleanup.user(form.email);
        await registerPage.registerAndWaitForResponse(form);

        await expect(registerPage.registerError).toHaveText(message);
        await expect(page).toHaveURL(/\/auth\/register$/);
      },
    );
  }

  // Client-side password rules. The message text is not asserted: it is wrong (TS-018, TS-041), REG-11 covers the minimum.
  const passwordCases = [
    { id: 'REG-25', title: 'should reject the password when it has 7 characters', password: 'Ab1!xyz' },
    {
      id: 'REG-26',
      title: 'should reject the password when it has no upper-case letter',
      password: 'abcdefg1!',
    },
    {
      id: 'REG-27',
      title: 'should reject the password when it has no lower-case letter',
      password: 'ABCDEFG1!',
    },
    { id: 'REG-28', title: 'should reject the password when it has no digit', password: 'Abcdefg!x' },
    { id: 'REG-29', title: 'should reject the password when it has no symbol', password: 'Abcdefg1x' },
  ];

  for (const { id, title, password } of passwordCases) {
    test(title, { tag: ['@regression'], annotation: testCase(id) }, async ({ registerPage, cleanup }) => {
      const form = buildRegistration({ password });
      // The rest of the form is valid: if the client check ever stops blocking it, the account must not leak.
      cleanup.user(form.email);
      await registerPage.fillForm(form);
      await registerPage.submit();

      await expect(registerPage.fieldErrors).toHaveText([/Password/]);
    });
  }

  test.fixme(
    'should accept the customer when it is their 18th birthday',
    { tag: ['@regression'], annotation: [testCase('REG-08'), knownBug('TS-026')] },
    async ({ registerPage, loginPage, page, cleanup }) => {
      const form = buildRegistration({ dob: dateYearsAgo(18) });
      cleanup.user(form.email);
      await registerPage.registerAndWaitForResponse(form);

      await expect(page).toHaveURL(/\/auth\/login$/);
      await expect(loginPage.heading).toBeVisible();
    },
  );

  test.fixme(
    'should reject the customer when they are 75 or older',
    { tag: ['@regression'], annotation: [testCase('REG-09'), knownBug('TS-025')] },
    async ({ registerPage, page, cleanup }) => {
      const form = buildRegistration({ dob: dateYearsAgo(75) });
      cleanup.user(form.email);
      await registerPage.registerAndWaitForResponse(form);

      await expect(registerPage.registerError).toHaveText(TOO_OLD);
      await expect(page).toHaveURL(/\/auth\/register$/);
    },
  );

  test.fixme(
    'should save the house number when the customer registers',
    { tag: ['@regression'], annotation: [testCase('REG-10'), knownBug('TS-024')] },
    async ({ registerPage, userClient, cleanup }) => {
      const form = buildRegistration({ address: { ...VIENNA_ADDRESS, houseNumber: '42' } });

      cleanup.user(form.email);
      const response = await registerPage.registerAndWaitForResponse(form);
      expect(response.status()).toBe(201);

      const token = await userClient.loginAndGetToken({ email: form.email, password: form.password });
      const profile = await userClient.meAndParse(token);
      expect(profile.address?.house_number).toBe('42');
    },
  );

  test.fixme(
    'should name the 8-character minimum when the password is too short',
    { tag: ['@regression'], annotation: [testCase('REG-11'), knownBug('TS-018')] },
    async ({ registerPage }) => {
      await registerPage.fillForm(buildRegistration({ password: 'Ab1!xyz' }));
      await registerPage.submit();

      await expect(registerPage.fieldErrors).toHaveText([/8 characters/]);
    },
  );

  test(
    'should fill street, city and state from the postcode lookup when the address is entered',
    { tag: ['@regression'], annotation: testCase('REG-12') },
    async ({ registerPage, postcodeClient }) => {
      const expected = await postcodeClient.lookupAndParse('DE', '10115', '5');
      // Guard: empty lookup values would make the field comparison below pass on an empty form.
      expect([expected.street, expected.city, expected.state]).toEqual([
        expect.stringMatching(/\S/),
        expect.stringMatching(/\S/),
        expect.stringMatching(/\S/),
      ]);

      await registerPage.address.fillAndLookUp({ country: 'DE', postalCode: '10115', houseNumber: '5' });

      await expect(registerPage.address.street).toHaveValue(expected.street);
      await expect(registerPage.address.city).toHaveValue(expected.city);
      await expect(registerPage.address.state).toHaveValue(expected.state);
    },
  );
});
