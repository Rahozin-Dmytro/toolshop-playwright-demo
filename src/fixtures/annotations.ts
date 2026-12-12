/** Links a test to its case in docs/test-cases.md; shown in the HTML report. */
export function testCase(id: string): { type: string; description: string } {
  return { type: 'test case', description: `${id} — docs/test-cases.md` };
}

/** Links a test of a known app bug to the bug registry; the test asserts the correct behaviour and stays `fixme` until the fix. */
export function knownBug(id: string): { type: string; description: string } {
  return {
    type: 'issue',
    description: `${id} — verified app bug: the test keeps the correct expectation and passes once it is fixed (docs/exploratory.md §6)`,
  };
}
