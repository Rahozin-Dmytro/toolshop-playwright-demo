// Writes the test totals of a CI run to the job summary (the run's page on GitHub), so the result is visible
// without downloading the HTML report. Input: the JSON report that `merge-reports` writes next to the HTML one.
// Usage: node scripts/ci-summary.mjs <results.json>   (appends to $GITHUB_STEP_SUMMARY, or prints locally)
import { appendFileSync, readFileSync } from 'node:fs';
import process from 'node:process';

const [resultsFile] = process.argv.slice(2);
if (!resultsFile) throw new Error('Usage: node scripts/ci-summary.mjs <results.json>');

const report = JSON.parse(readFileSync(resultsFile, 'utf8'));
const { expected, unexpected, flaky, skipped, duration } = report.stats;

/** Titles of the failed tests: every spec whose final outcome is "unexpected". */
function failedTitles(suites, path = []) {
  return suites.flatMap((suite) => [
    ...(suite.specs ?? [])
      .filter((spec) => spec.tests.some((test) => test.status === 'unexpected'))
      .map((spec) => [...path, suite.title, spec.title].filter(Boolean).join(' › ')),
    ...failedTitles(suite.suites ?? [], [...path, suite.title]),
  ]);
}

const failed = failedTitles(report.suites);
const lines = [
  `## Playwright: ${unexpected > 0 ? '❌ failed' : '✅ passed'}`,
  '',
  '| Passed | Failed | Flaky | Skipped (known bugs, `test.fixme`) | Duration |',
  '| --- | --- | --- | --- | --- |',
  `| ${expected} | ${unexpected} | ${flaky} | ${skipped} | ${Math.round(duration / 1000)} s |`,
  '',
  ...(failed.length > 0 ? ['**Failed:**', ...failed.map((title) => `- ${title}`), ''] : []),
  'Full report: the `playwright-report` artifact of this run.',
  '',
];

const summaryFile = process.env.GITHUB_STEP_SUMMARY;
if (summaryFile) appendFileSync(summaryFile, lines.join('\n'));
else process.stdout.write(lines.join('\n'));
