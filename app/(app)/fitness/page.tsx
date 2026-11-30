import { requireSession } from "@/lib/auth/dal";
import { getFitnessData } from "@/lib/fitness";
import { getFitnessContext } from "@/lib/training";
import { FitnessView } from "@/components/fitness/fitness-view";

export default async function FitnessPage() {
  const session = await requireSession();
  const [data, context] = await Promise.all([getFitnessData(session.user.id), getFitnessContext(session.user.id)]);
  return <FitnessView data={data} context={context} />;
}
