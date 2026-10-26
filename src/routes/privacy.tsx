import { createFileRoute } from "@tanstack/react-router";
import { Card, PageHeader } from "@/components/adr/ui";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy & ethics — ADR Insight" },
      { name: "description", content: "Data minimisation, anonymisation and research ethics guidance for ADR Insight." },
      { property: "og:title", content: "Privacy & ethics — ADR Insight" },
      { property: "og:description", content: "Privacy and ethics guidance for pharmacovigilance research." },
    ],
  }),
  component: Privacy,
});

function Privacy() {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader title="Privacy & research ethics" subtitle="ADR Insight is an educational and research tool, not a regulatory reporting system." />
      <Card title="Data minimisation">
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>Never record names, initials, hospital/record numbers, national IDs, phone numbers, addresses or exact dates of birth.</li>
          <li>Each case receives a random patient code that cannot be traced back to the person. Keep any linkage key (if your protocol requires one) offline and secured, outside this app.</li>
          <li>Age is captured as an age group, not a birth date.</li>
          <li>The form warns you if free text looks like it contains an identifier.</li>
        </ul>
      </Card>
      <Card title="Ethics">
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>Obtain institutional ethics/IRB approval and follow your site's consent requirements before collecting study data.</li>
          <li>Serious or unexpected ADRs should also be reported to your national pharmacovigilance centre through official channels.</li>
          <li>Causality, severity and preventability scores support — and do not replace — judgement by qualified professionals.</li>
          <li>Reports show descriptive counts only; any conclusions must come from your own validated analysis.</li>
        </ul>
      </Card>
      <Card title="Demo data">
        <p className="text-sm">Demo records are entirely fictional, prefixed with <code>DEMO-</code>, and marked on exports. They must not be presented as research findings.</p>
      </Card>
    </div>
  );
}
