import { requireSession } from "@/lib/auth/dal";
import { getFitnessData } from "@/lib/fitness";
import { FitnessView } from "@/components/fitness/fitness-view";

export default async function FitnessPage() {
  const session = await requireSession();
  const data = await getFitnessData(session.user.id);
  return <FitnessView data={data} />;
}
