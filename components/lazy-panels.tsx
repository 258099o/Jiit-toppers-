'use client';

import dynamic from 'next/dynamic';
import { SkeletonCard } from '@/components/ui/display';

/**
 * The largest tools, split into their own chunks: a page downloads a tool's
 * code only when that tool (or its tab) is actually shown. Placeholders match
 * expected block heights to avoid CLS jumps when hydrated chunks mount.
 */
const loadingGrid = (minHeight = 320) => function LoadingGrid() {
  return (
    <div className="grid grid-2" style={{ minHeight }} aria-hidden="true">
      <SkeletonCard lines={4} />
      <SkeletonCard lines={4} />
    </div>
  );
};

export const PlacementsAnalytics = dynamic(() => import('./placements-analytics').then(mod => mod.PlacementsAnalytics), { loading: loadingGrid(360) });
export const HackathonDashboard = dynamic(() => import('./hackathon-dashboard').then(mod => mod.HackathonDashboard), { loading: loadingGrid(420) });
export const AcademicRecordsManager = dynamic(() => import('./academic-records-manager').then(mod => mod.AcademicRecordsManager), { loading: loadingGrid(360) });
export const ResourceLibrary = dynamic(() => import('./resource-library').then(mod => mod.ResourceLibrary), { loading: loadingGrid(360) });
export const ApplicationBoard = dynamic(() => import('./careers/application-board').then(mod => mod.ApplicationBoard), { loading: loadingGrid(340) });

export const FocusTimer = dynamic(() => import('@/components/study/focus-timer').then(mod => mod.FocusTimer), { loading: () => <div style={{ minHeight: 220 }} aria-hidden="true"><SkeletonCard lines={4} /></div> });
export const Flashcards = dynamic(() => import('@/components/study/flashcards').then(mod => mod.Flashcards), { loading: () => <div style={{ minHeight: 240 }} aria-hidden="true"><SkeletonCard lines={4} /></div> });
export const ExamDay = dynamic(() => import('@/components/exams/exam-day').then(mod => mod.ExamDay), { loading: () => <div style={{ minHeight: 220 }} aria-hidden="true"><SkeletonCard lines={3} /></div> });
export const QuizMe = dynamic(() => import('@/components/study/quiz-me').then(mod => mod.QuizMe), { ssr: false, loading: () => <div style={{ minHeight: 260 }} aria-hidden="true"><SkeletonCard lines={4} /></div> });
export const LeavePlanner = dynamic(() => import('@/components/attendance/leave-planner').then(mod => mod.LeavePlanner), { ssr: false, loading: () => <div style={{ minHeight: 220 }} aria-hidden="true"><SkeletonCard lines={3} /></div> });
export const SharedTimetableImport = dynamic(() => import('@/components/timetable/share-timetable').then(mod => mod.SharedTimetableImport), { ssr: false, loading: () => <div style={{ minHeight: 160 }} aria-hidden="true"><SkeletonCard lines={2} /></div> });
export const RestPlanner = dynamic(() => import('@/components/timetable/rest-planner').then(mod => mod.RestPlanner), { ssr: false, loading: () => <div style={{ minHeight: 200 }} aria-hidden="true"><SkeletonCard lines={3} /></div> });
