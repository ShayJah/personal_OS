import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { clientByToken } from "@/lib/studio/demo";
import { StudioProvider } from "@/components/studio/store";
import { PortalApp } from "@/components/studio/portal-app";

/**
 * A client's own portal. The token in the address is the key: each one opens exactly one client's work.
 * Only the sample clients exist for now; real clients are added once the studio is saved to the database.
 */
type Params = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { token } = await params;
  const client = clientByToken(token);
  if (!client) return { title: "Portal not found", robots: { index: false, follow: false } };
  return {
    title: `${client.name} · cobuu`,
    description: `Videos, approvals and uploads for ${client.name}.`,
    robots: { index: false, follow: false },
    manifest: `/api/studio/manifest/${encodeURIComponent(token)}`,
    appleWebApp: { capable: true, title: client.name, statusBarStyle: "black-translucent" },
  };
}

export async function generateViewport({ params }: Params): Promise<Viewport> {
  const { token } = await params;
  return { themeColor: clientByToken(token)?.color ?? "#ebe3d3" };
}

export default async function PortalPage({ params }: Params) {
  const { token } = await params;
  const client = clientByToken(token);
  if (!client) notFound();
  return (
    <StudioProvider initialNow={new Date().toISOString()}>
      <PortalApp clientId={client.id} />
    </StudioProvider>
  );
}
