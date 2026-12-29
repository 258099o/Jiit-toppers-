import test from 'node:test';
import { studentRowsSuite } from './fixtures/student-rows-suite.mjs';

// As production could connect after the switch in docs/security-posture.md.
if (process.env.RUN_DB_INTEGRATION === '1') studentRowsSuite({ limited: true });
else test('student row rules on a real database', { skip: 'needs RUN_DB_INTEGRATION=1 and DATABASE_URL' }, () => {});
