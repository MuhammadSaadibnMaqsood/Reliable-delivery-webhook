import { Suspense } from "react";
import { PageLoader } from "@/components/ui/loading";
import { EventsAndRetriesView } from "./events-view";

async function EventsContent({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <EventsAndRetriesView projectId={projectId} />;
}

export default function EventsPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <PageLoader />
        </div>
      }
    >
      <EventsContent params={params} />
    </Suspense>
  );
}
