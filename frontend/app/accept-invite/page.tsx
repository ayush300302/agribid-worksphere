import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { AcceptInviteContainer } from "@/containers/accept-invite/accept-invite-container";

export default function AcceptInvitePage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAFCFA] p-4">
      <Suspense
        fallback={
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Loader2 size={18} className="animate-spin text-[#14532D]" />
            Loading...
          </div>
        }
      >
        <AcceptInviteContainer />
      </Suspense>
    </div>
  );
}
