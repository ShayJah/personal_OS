import { requireSession } from "@/lib/auth/dal";
import { getFitnessContext } from "@/lib/training";
import { DEMO_IDEAS, DEMO_POSTS } from "@/lib/media/demo";
import { MediaView } from "@/components/media/media-view";

// Demo content only for now: nothing is read from or posted to a platform until accounts are connected with Sheja's go-ahead.
export default async function MediaPage() {
  const session = await requireSession();
  const { timezone } = await getFitnessContext(session.user.id);
  return <MediaView ideas={DEMO_IDEAS} posts={DEMO_POSTS} now={new Date()} timezone={timezone} />;
}
