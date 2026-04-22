'use client';

import { redirect } from 'next/navigation';

export default function RootPage() {
  redirect('/app/my-tasks');
}
