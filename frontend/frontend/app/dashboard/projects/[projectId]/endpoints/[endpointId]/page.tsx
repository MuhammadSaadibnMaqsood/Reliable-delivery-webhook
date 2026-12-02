import { Suspense } from "react";
import { PageLoader } from "@/components/ui/loading";
import { EndpointDetailView } from "./endpoint-detail-view";

async function EndpointDetailContent({
  params,
}: {
  params: Promise<{ projectId: string; endpointId: string }>;
}) {
  const { projectId, endpointId } = await params;
  return <EndpointDetailView projectId={projectId} endpointId={endpointId} />;
}

export default function EndpointDetailPage({
  params,
}: {
  params: Promise<{ projectId: string; endpointId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <PageLoader />
        </div>
      }
    >
      <EndpointDetailContent params={params} />
    </Suspense>
  );
}
