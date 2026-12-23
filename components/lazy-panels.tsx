'use client';

import dynamic from 'next/dynamic';
import { SkeletonCard } from '@/components/ui/display';

/**
 * The largest tools, split into their own chunks: a page downloads a tool's
 * code only when that tool (or its tab) is actually shown.
 */
const loading = () => (
  <div className="grid grid-2" aria-hidden="true"><SkeletonCard /><SkeletonCard /></div>
);

export const PlacementsAnalytics = dynamic(() => import('./placements-analytics').then(mod => mod.PlacementsAnalytics), { loading });
export const HackathonDashboard = dynamic(() => import('./hackathon-dashboard').then(mod => mod.HackathonDashboard), { loading });
export const AcademicRecordsManager = dynamic(() => import('./academic-records-manager').then(mod => mod.AcademicRecordsManager), { loading });
export const ResourceLibrary = dynamic(() => import('./resource-library').then(mod => mod.ResourceLibrary), { loading });
export const ApplicationBoard = dynamic(() => import('./careers/application-board').then(mod => mod.ApplicationBoard), { loading });

export const FocusTimer = dynamic(() => import('@/components/study/focus-timer').then(mod => mod.FocusTimer), { loading: () => <SkeletonCard lines={4} /> });
export const Flashcards = dynamic(() => import('@/components/study/flashcards').then(mod => mod.Flashcards), { loading: () => <SkeletonCard lines={4} /> });
export const ExamDay = dynamic(() => import('@/components/exams/exam-day').then(mod => mod.ExamDay));
export const SkipDayCard = dynamic(() => import('@/components/attendance/skip-day-card').then(mod => mod.SkipDayCard), { ssr: false, loading: () => <SkeletonCard lines={3} /> });
export const QuizMe = dynamic(() => import('@/components/study/quiz-me').then(mod => mod.QuizMe), { ssr: false, loading: () => <SkeletonCard lines={4} /> });
export const LeavePlanner = dynamic(() => import('@/components/attendance/leave-planner').then(mod => mod.LeavePlanner), { ssr: false, loading: () => <SkeletonCard lines={3} /> });
export const SharedTimetableImport = dynamic(() => import('@/components/timetable/share-timetable').then(mod => mod.SharedTimetableImport), { ssr: false });
export const RestPlanner = dynamic(() => import('@/components/timetable/rest-planner').then(mod => mod.RestPlanner), { ssr: false, loading: () => <SkeletonCard lines={3} /> });
