export interface DashboardCard {
  icon: string;
  title: string;
  description: string;
  /** Real application route the card opens. */
  to: string;
}

export const dashboardCards: DashboardCard[] = [
  { icon: '◉', title: 'Raw AI responses', description: 'Preserve complete platform responses exactly as received.', to: '/upload' },
  { icon: '⌘', title: 'Prompt bank', description: 'Work with the frozen P01–P40 benchmark prompt structure.', to: '/prompts' },
  { icon: '✓', title: 'Citation audits', description: 'Review DOI verification and claim-support evidence.', to: '/audits' },
  { icon: '⇩', title: 'Export packages', description: 'Prepare JSON, CSV, JSONL and workbook-compatible data.', to: '/exports' },
  { icon: '▤', title: 'Research manuscript', description: 'Keep the evidence trail connected to the final study.', to: '/manuscript' },
  { icon: '◌', title: 'Collection protocol', description: 'Follow the rules for genuine, reproducible collection.', to: '/protocol' },
];

/** Every route the application registers. Dashboard cards must point at one of these. */
export const appRoutes = ['/', '/files', '/upload', '/prompts', '/audits', '/exports', '/manuscript', '/protocol', '/team', '/login'];
