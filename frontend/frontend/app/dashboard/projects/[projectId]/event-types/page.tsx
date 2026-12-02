import { Suspense } from "react";
import { PageLoader } from "@/components/ui/loading";
import { EventTypesView } from "./event-types-view";

async function EventTypesContent({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <EventTypesView projectId={projectId} />;
}

export default function EventTypesPage({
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
      <EventTypesContent params={params} />
    </Suspense>
  );
}
