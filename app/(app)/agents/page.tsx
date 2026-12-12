import { AgentsView } from "./agents-view";
import { loadAgentsData } from "./load";

export default async function AgentsPage({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const { demo } = await searchParams;
  return <AgentsView {...await loadAgentsData(demo)} />;
}
