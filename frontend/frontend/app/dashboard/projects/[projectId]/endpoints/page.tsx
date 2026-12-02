import { Suspense } from "react";
import { PageLoader } from "@/components/ui/loading";
import { EndpointsView } from "./endpoints-view";

async function EndpointsContent({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <EndpointsView projectId={projectId} />;
}

export default function EndpointsPage({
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
      <EndpointsContent params={params} />
    </Suspense>
  );
}
