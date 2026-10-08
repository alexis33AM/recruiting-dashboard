import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";

const KPI_PLACEHOLDERS = [
  {
    label: "Terminal arrivals",
    hint: "Drivers who reached terminal",
  },
  {
    label: "Hired drivers",
    hint: "Drivers successfully employed",
  },
  {
    label: "Paid drivers",
    hint: "Employed 30 days after hire",
  },
  {
    label: "Conversion",
    hint: "Rate definition pending confirmation",
  },
] as const;

export function EmptyDashboard() {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {KPI_PLACEHOLDERS.map((kpi) => (
          <Card key={kpi.label} size="sm" className="shadow-none">
            <CardHeader className="gap-3">
              <CardDescription>{kpi.label}</CardDescription>
              <CardTitle className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
                —
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">{kpi.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-3 lg:grid-cols-5">
        <Card className="shadow-none lg:col-span-3">
          <CardHeader className="border-b">
            <CardTitle>Recruiting volume</CardTitle>
            <CardDescription>
              Terminal, hired, and paid counts by period will appear here.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EmptyState
              className="border-0 bg-transparent px-0 py-10"
              title="No volume to chart"
              description="Charts stay empty until driver records exist. Analytics are not calculated in this phase."
            />
          </CardContent>
        </Card>

        <Card className="shadow-none lg:col-span-2">
          <CardHeader className="border-b">
            <CardTitle>Recruiter leaderboard</CardTitle>
            <CardDescription>
              Rankings by arrivals, hires, paid, and conversion.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EmptyState
              className="border-0 bg-transparent px-0 py-10"
              title="No recruiters to rank"
              description="The leaderboard will use live records. No sample production data is loaded."
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
