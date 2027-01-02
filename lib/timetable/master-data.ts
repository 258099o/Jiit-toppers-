/** Server-only consumers include the master weekly pages and source shared offerings. */
import schedules from './master-schedules.json';
import s624 from '../../public/timetables/even-2027/shared-62-4.json';
import s626 from '../../public/timetables/even-2027/shared-62-6.json';
import s628 from '../../public/timetables/even-2027/shared-62-8.json';
import s1284 from '../../public/timetables/even-2027/shared-128-4.json';
import s1286 from '../../public/timetables/even-2027/shared-128-6.json';
import s1288 from '../../public/timetables/even-2027/shared-128-8.json';
export const masterWeeklySchedules = schedules;
export const masterAllSchedules = {
  ...schedules,
  ...Object.fromEntries(([
    ['62',4,s624],['62',6,s626],['62',8,s628],
    ['128',4,s1284],['128',6,s1286],['128',8,s1288],
  ] as const).map(([campus,semester,slots]) => [`shared-${campus}-${semester}`, {campus,semester,programme:'B.Tech',batch:'Shared offerings',slots}])),
};
