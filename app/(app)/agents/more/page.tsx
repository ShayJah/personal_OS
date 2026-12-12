import { loadAgentsData } from "../load";
import { MoreView } from "./more-view";

export const metadata = { title: "Behind the scenes" };

export default async function AgentsMorePage({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const { demo } = await searchParams;
  return <MoreView {...await loadAgentsData(demo)} />;
}
