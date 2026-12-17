import { Suspense } from "react";
import { permanentRedirect } from "next/navigation";

async function RedirectToGameCenter({
  params,
}: {
  params: Promise<{ gameId: string }>;
}): Promise<never> {
  const { gameId } = await params;
  permanentRedirect(`/game/${gameId}`);
}

export default function LegacyGamePreviewRedirect({
  params,
}: {
  params: Promise<{ gameId: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <RedirectToGameCenter params={params} />
    </Suspense>
  );
}
