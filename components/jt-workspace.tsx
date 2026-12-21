import { BookOpen, BriefcaseBusiness, Building2, CalendarDays, Calculator, GraduationCap, Library, MapPin, ShieldCheck, Users, type LucideIcon } from 'lucide-react';
import type { Section } from './jt-navigation';
import { Reveal } from './reveal';
import { AcademicCalculators } from './academic-calculators';
import { PyqDiscovery } from './pyq-discovery';
import { PersonalPyqTracker } from './personal-pyq-tracker';
import { StudyPlanner } from './study-planner';
import { ExamSchedulePlanner } from './exam-schedule-planner';
import { OfficialJiitLinks } from './official-jiit-links';
import { PlacementsAnalytics } from './placements-analytics';
import { ResourceLibrary } from './resource-library';

type WorkspaceSection = Exclude<Section, 'home' | 'hackathons'>;
type WorkspaceCard = { title: string; body: string; icon: LucideIcon };
const cardTones = ['yellow', 'orange', 'amber'] as const;

const descriptions: Record<WorkspaceSection, { eyebrow: string; title: string; lead: string; cards: WorkspaceCard[] }> = {
  academics: { eyebrow: 'ACADEMICS', title: 'Academic Explorer', lead: 'Explore your programme, curriculum and courses. Connect a verified curriculum before relying on course details.', cards: [{title:'Programme & curriculum',body:'Programme, branch, admission batch and curriculum version.',icon:GraduationCap},{title:'Attendance planner',body:'Estimate attendance scenarios from your own inputs; no institutional attendance is connected.',icon:Calculator},{title:'Timetable',body:'A workspace for your class schedule once you add or connect your timetable.',icon:CalendarDays}] },
  resources: { eyebrow: 'STUDY VAULT', title: 'Study smarter.', lead: 'Share Google Drive links to notes, previous-year papers and other academic material. Admins review each link before it becomes available to everyone.', cards: [{title:'Community resource library',body:'Submit Google Drive links and discover admin-approved notes, papers, assignments and study material.',icon:BookOpen},{title:'Previous-year papers',body:'Open the existing PYQJIIT archive and browse by year and branch.',icon:Library},{title:'Resource verification',body:'Future contributions must show source, contributor and review status.',icon:ShieldCheck}] },
  exams: { eyebrow: 'EXAM CENTER', title: 'Prepare with context.', lead: 'Bring schedules, syllabus coverage and past papers into one preparation workflow.', cards: [{title:'Exam schedule',body:'Display dates and rooms only when backed by a published source.',icon:CalendarDays},{title:'PYQ history',body:'Track topics that appeared in available past papers; avoid unsupported predictions.',icon:BookOpen},{title:'Grade planner',body:'Model possible marks and outcomes without presenting estimates as official grades.',icon:Calculator}] },
  placements: { eyebrow: 'CAREER', title: 'Placement Archive', lead: 'A structured collection for company information, preparation resources and student experiences.', cards: [{title:'Company directory',body:'Separate official recruiter information from community submissions.',icon:BriefcaseBusiness},{title:'Interview experiences',body:'Student-submitted experiences with moderation and dates.',icon:Users},{title:'Preparation',body:'Organise OA practice, interview topics and resume resources.',icon:BookOpen}] },
  campus: { eyebrow: 'CAMPUS', title: 'Know your campus.', lead: 'Campus information for Sector 62 and Sector 128, with clear source and freshness labels.', cards: [{title:'Shuttle & routes',body:'Publish route information only after its source and validity are checked.',icon:MapPin},{title:'Library & study spaces',body:'Collect location and access information with last-verified dates.',icon:Library},{title:'Facilities',body:'Campus utilities and facility directory.',icon:Building2}] },
  community: { eyebrow: 'COMMUNITY', title: 'Students helping students.', lead: 'Student-led spaces for collaboration, questions and events, with moderation built in.', cards: [{title:'Team finder',body:'Find collaborators for projects and hackathons.',icon:Users},{title:'Discussions',body:'Ask course questions and share useful answers.',icon:BookOpen},{title:'Clubs & events',body:'Discover student activities and campus events.',icon:CalendarDays}] },
};

export function JTWorkspace({ section, query }: { section: WorkspaceSection; query: string }) {
  const page = descriptions[section];
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const cards = page.cards.filter(card => !normalizedQuery || `${card.title} ${card.body}`.toLocaleLowerCase().includes(normalizedQuery));

  return (
    <section className="jt-page jt-enter" key={section}>
      <div className="jt-workspace-hero">
        <span className="jt-kicker jt-kicker-pill">{page.eyebrow}</span>
        <h1>{page.title}</h1>
        <p className="jt-lead">{page.lead}</p>
      </div>

      {normalizedQuery && (
        <p role="status" className="jt-lead" style={{ fontSize: 13 }}>
          Showing {cards.length} matching workspace item{cards.length === 1 ? '' : 's'}.
        </p>
      )}

      {cards.length ? (
        <div className="jt-grid jt-three">
          {cards.map(({ title, body, icon: Icon }, index) => (
            <Reveal key={title} delayMs={index * 60}>
              <article className={`jt-card jt-tone-${cardTones[index % cardTones.length]}`}>
                <span className="jt-icon-badge jt-icon-badge-sm">
                  <Icon size={20} />
                </span>
                <h3>{title}</h3>
                <p>{body}</p>
                <div className="jt-card-foot">
                  <span className="jt-pill">{section === 'resources' && title === 'Previous-year papers' ? 'External source' : 'Planned / foundation'}</span>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      ) : (
        <div className="jt-card" role="status">
          <h3>No matching items</h3>
          <p>Try a different search term.</p>
        </div>
      )}

      {section === 'academics' && <AcademicCalculators />}
      {section === 'resources' && <><ResourceLibrary /><PyqDiscovery /><PersonalPyqTracker /></>}
      {section === 'exams' && <StudyPlanner />}
      {section === 'exams' && <ExamSchedulePlanner />}
      {section === 'placements' && <PlacementsAnalytics externalQuery={query} />}
      <OfficialJiitLinks section={section} />
      {section !== 'resources' && (
        <p className="jt-lead" style={{ fontSize: 13, marginTop: 24 }}>
          This workspace includes planning surfaces and verified source links, but its placeholder cards are not live JIIT services or official records.
        </p>
      )}
    </section>
  );
}
