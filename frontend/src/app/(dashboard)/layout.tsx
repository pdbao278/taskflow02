import { redirect } from 'next/navigation';

// All dashboard routes moved to /app/* per design-system.md Section 9
export default function OldDashboardLayout({ children }: { children: React.ReactNode }) {
  redirect('/app/my-tasks');
}
