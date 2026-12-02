import { Suspense } from "react";
import { PageLoader } from "@/components/ui/loading";
import { ApiKeysView } from "./api-keys-view";

async function ApiKeysContent({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <ApiKeysView projectId={projectId} />;
}

export default function ApiKeysPage({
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
      <ApiKeysContent params={params} />
    </Suspense>
  );
}
