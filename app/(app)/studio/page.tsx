import type { Metadata } from "next";
import { requireSession } from "@/lib/auth/dal";
import { keyMode } from "@/lib/studio/stripe";
import { StudioProvider } from "@/components/studio/store";
import { StudioApp } from "@/components/studio/studio-app";

export const metadata: Metadata = { title: "Studio · Amahoro" };

// Sample clients for now: the pipeline is saved in the browser until the studio's tables are added (docs/studio.md).
export default async function StudioPage() {
  await requireSession();
  return (
    <StudioProvider initialNow={new Date().toISOString()}>
      <StudioApp stripeMode={keyMode()} />
    </StudioProvider>
  );
}
