import { Suspense } from "react";
import { PageLoader } from "@/components/ui/loading";
import { ProjectOverviewView } from "./project-overview-view";

async function ProjectOverviewContent({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <ProjectOverviewView projectId={projectId} />;
}

export default function ProjectOverviewPage({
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
      <ProjectOverviewContent params={params} />
    </Suspense>
  );
}
