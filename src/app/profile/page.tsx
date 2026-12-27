import { Suspense } from "react";
import ProfileClient from "@/components/ProfileClient";

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[70vh] items-center justify-center text-sm text-zinc-400">
          Loading profile...
        </div>
      }
    >
      <ProfileClient />
    </Suspense>
  );
}
