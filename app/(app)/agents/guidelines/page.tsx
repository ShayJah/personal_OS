import ReactMarkdown from "react-markdown";
import { requireSession } from "@/lib/auth/dal";
import { OPERATING_GUIDELINES } from "@/lib/my-agents/guidelines";
import { loadGuide } from "@/lib/my-agents/sheet";
import { Card } from "@/components/ui/card";

export default async function AgentGuidelinesPage() {
  const session = await requireSession();
  const guide = await loadGuide(session.user.id);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <div>
        <p className="eyebrow">My agents</p>
        <h1 className="mt-1 font-serif text-4xl sm:text-5xl">Operating guidelines</h1>
        <p className="mt-1 text-sm text-muted">How Claude, Instinct, Muse and Gemini split work, share context and stay safe.</p>
      </div>

      <Card className="prose prose-sm max-w-none dark:prose-invert">
        <ReactMarkdown>{OPERATING_GUIDELINES}</ReactMarkdown>
      </Card>

      <Card>
        <p className="eyebrow">Live from the bridge sheet&apos;s Guide tab</p>
        {!guide || guide.length === 0 ? (
          <p className="mt-3 text-sm text-muted">The Guide tab shows here once the bridge sheet is connected.</p>
        ) : (
          <dl className="mt-3 space-y-2 text-sm">
            {guide
              .filter((row) => row.some((c) => c?.trim()))
              .map((row, i) =>
                row.length === 1 ? (
                  <dt key={i} className="pt-3 font-semibold">
                    {row[0]}
                  </dt>
                ) : (
                  <dd key={i} className="grid grid-cols-[8rem_1fr] gap-3">
                    <span className="text-muted">{row[0]}</span>
                    <span>{row.slice(1).join(" ")}</span>
                  </dd>
                )
              )}
          </dl>
        )}
      </Card>
    </div>
  );
}
