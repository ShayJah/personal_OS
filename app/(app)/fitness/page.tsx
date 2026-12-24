import { after } from "next/server";
import { requireSession } from "@/lib/auth/dal";
import { getFitnessData } from "@/lib/fitness";
import { getFitnessContext } from "@/lib/training";
import { getBodyStats } from "@/lib/body";
import { syncGoogleHealth } from "@/lib/google-health";
import { FitnessView } from "@/components/fitness/fitness-view";

const STALE_AFTER_MIN = 180;

export default async function FitnessPage() {
  const session = await requireSession();
  const userId = session.user.id;
  const [data, context, body] = await Promise.all([getFitnessData(userId), getFitnessContext(userId), getBodyStats(userId)]);

  // Opening Fitness refreshes in the background when the last sync is stale, so the next load is current.
  const h = context.connections.googleHealth;
  if (h.connected && !h.error && (h.syncedMinutesAgo == null || h.syncedMinutesAgo > STALE_AFTER_MIN)) {
    after(() => syncGoogleHealth(userId).catch((err) => console.error("Background Google Health sync failed:", err)));
  }

  return <FitnessView data={data} context={context} body={body} />;
}
