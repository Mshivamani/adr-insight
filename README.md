# ADR Insight

Build ADR Insight, a professional Pharmacovigilance & Clinical Research web application, using the dashboard screenshot attached in this conversation as the visual reference. Prioritize a close visual match: airy pale icy-blue background, white rounded analytics cards, slim left sidebar, top search/profile bar, compact KPI cards, donut and trend charts, and recent ADR cases. Make it mobile-first and responsive. Build functional navigation, ADR registration with anonymized patient codes and multiple suspected drugs, searchable/filterable case management, data-derived dashboard and reports, assessment worksheets (WHO-UMC, Naranjo, Hartwig–Siegel, Schumock–Thornton with transparent validated logic), CSV/XLSX exports, PDF report generation, and a separate Demo Mode with 20–30 clearly fictional records and reset. Use React + TypeScript, Tailwind, Recharts, Lucide and reusable components. Add real Supabase authentication/database/RLS if supported and configured; otherwise clearly label demo mode and do not fake production auth or persistence. No fake analytics, decorative buttons, or fabricated research conclusions. Minimize patient data, never collect direct identifiers, include privacy/ethics reminders and footer: “ADR Insight | Pharm.D Research Project | Educational and Research Use Only”. Inspect and upgrade the supplied existing ADR Insight HTML if available in project context; preserve its existing identity and working features rather than making a generic hospital template. Explain remaining setup requirements.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://adr-insight.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/53264345-df08-4941-875f-ef44e4f48aec).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
