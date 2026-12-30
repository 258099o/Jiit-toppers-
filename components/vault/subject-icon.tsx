import { Atom, Binary, BookOpen, BrainCircuit, ChartLine, CircuitBoard, Code, Cog, Database, FlaskConical, Languages, Leaf, Network, Palette, Radio, Scale, Sigma, Smartphone, type LucideIcon } from 'lucide-react';

/** First match wins, so the narrower topics come first. */
const TOPICS: [RegExp, LucideIcon][] = [
  [/machine learning|artificial intell|neural|\bai\b/i, BrainCircuit],
  [/environment|biolog|biotech/i, Leaf],
  [/mobile|android/i, Smartphone],
  [/database|data min|big data/i, Database],
  [/network|internet|cloud/i, Network],
  [/signal|communication sys|electromag|antenna/i, Radio],
  [/math|calculus|algebra|probability|statistic|discrete/i, Sigma],
  [/physics|quantum/i, Atom],
  [/chemis/i, FlaskConical],
  [/electronic|electrical|circuit|vlsi|digital|microprocessor/i, CircuitBoard],
  [/algorithm|data structure|theory of comp|automata/i, Binary],
  [/program|software dev|coding|web/i, Code],
  [/software eng|operating|system|workshop|mechanic/i, Cog],
  [/econom|financ|management|market|quantitative/i, ChartLine],
  [/english|language|communication|literature/i, Languages],
  [/law|ethic|value|constitution/i, Scale],
  [/design|graphic|drawing/i, Palette],
];

export function SubjectIcon({ name, size = 18 }: { name: string; size?: number }) {
  const Icon = TOPICS.find(([pattern]) => pattern.test(name))?.[1] ?? BookOpen;
  return <Icon size={size} aria-hidden="true" />;
}
