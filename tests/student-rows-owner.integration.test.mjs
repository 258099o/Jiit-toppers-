import test from 'node:test';
import { studentRowsSuite } from './fixtures/student-rows-suite.mjs';

// As production connects today: the owner, which skips the row rules until it becomes jt_student.
if (process.env.RUN_DB_INTEGRATION === '1') studentRowsSuite({ limited: false });
else test('student row rules on a real database', { skip: 'needs RUN_DB_INTEGRATION=1 and DATABASE_URL' }, () => {});
