import { NextResponse } from "next/server";
import { clientByToken } from "@/lib/studio/demo";

/** Each client's portal installs as its own Home Screen app that opens straight to their page, not to PersonalOS. */
export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const client = clientByToken(token);
  if (!client) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const start = `/portal/${encodeURIComponent(client.token)}`;
  return NextResponse.json(
    {
      name: `${client.name} · cobuu`,
      short_name: client.name.split(" ")[0],
      id: start,
      start_url: start,
      scope: start,
      display: "standalone",
      background_color: "#ebe3d3",
      theme_color: client.color,
      icons: [
        { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      ],
    },
    { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" } },
  );
}
