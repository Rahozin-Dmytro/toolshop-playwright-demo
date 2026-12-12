import { expect, test, testCase } from '../../../src/fixtures';

const ROOT_CATEGORIES = ['hand-tools', 'power-tools', 'other'];

test.describe('Data integrity', { tag: ['@api', '@db'] }, () => {
  for (const slug of ROOT_CATEGORIES) {
    test(
      `should list every stored ${slug} product when the list is filtered by its slug`,
      { tag: ['@regression'], annotation: testCase('DB-02') },
      async ({ db, productClient }) => {
        const stored = await db.productCountsByRootCategory();

        const listed = await productClient.listAndParse({ by_category_slug: slug });

        expect(listed.total).toBe(stored.find((row) => row.slug === slug)?.count);
      },
    );
  }

  test(
    'should store the password as a bcrypt hash when a customer registers',
    { tag: ['@regression'], annotation: testCase('DB-03') },
    async ({ db, createdUser }) => {
      const stored = await db.passwordHashOf(createdUser.email);

      expect(stored).not.toBe(createdUser.password);
      expect(stored).toMatch(/^\$2y\$/);
      expect(stored).toHaveLength(60);
    },
  );
});
