'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function VolunteerRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/impact?tab=volunteer');
  }, [router]);

  return (
    <div className="py-20 text-center text-stone-500 font-mono text-sm">
      Forwarding to Volunteer Hours under Impact...
    </div>
  );
}
