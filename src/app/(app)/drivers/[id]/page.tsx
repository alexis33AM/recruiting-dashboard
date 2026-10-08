import type { Metadata } from "next";
import Link from "next/link";

import { DrugTestFirstLoadPanel } from "@/components/recruiting/drug-test-first-load-form";
import { EndEmploymentForm, HireForm, ReturnForm } from "@/components/recruiting/lifecycle-forms";
import { DenseTable } from "@/components/recruiting/form-ui";
import { SetupNotice, TextLink } from "@/components/recruiting/setup-notice";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { captureLoadError } from "@/lib/recruiting/load";
import { utcTodayIso } from "@/lib/recruiting/paid";
import { getRecruitingService } from "@/lib/recruiting/server";
import type { DriverRecordDetail, Recruiter } from "@/lib/recruiting/types";

export const metadata: Metadata = {
  title: "Driver record",
};

export default async function DriverRecordDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const asOf = utcTodayIso();
  let error: unknown;
  let detail: DriverRecordDetail | null = null;
  let recruiters: Recruiter[] = [];
  try {
    const service = await getRecruitingService();
    detail = await service.getDriverRecordDetail(id, asOf);
    recruiters = await service.listRecruiters();
  } catch (caught) {
    error = captureLoadError(caught);
  }

  if (!detail) {
    return (
      <>
        <PageHeader title="Driver record" description="Could not load this statistical record." />
        <SetupNotice error={error} />
      </>
    );
  }

  const hasOpenEpisode = detail.episodes.some((episode) => episode.ended_on === null);

  return (
    <>
      <PageHeader
        title={`${detail.person.first_name} ${detail.person.last_name}`}
        description="Statistical driver record. Paid and Active are derived. Employment episodes are not edited as raw CRUD."
        actions={<TextLink href={`/people/${detail.person.id}`}>Person</TextLink>}
      />
      <div className="mb-6 flex flex-wrap gap-2">
        <Badge variant={detail.isActive ? "secondary" : "outline"}>
          {detail.isActive ? "Active" : "Inactive"}
        </Badge>
        <Badge variant="outline">
          {detail.paidOn
            ? detail.paidEarnedAsOf
              ? `Paid on ${detail.paidOn}`
              : `Eligible ${detail.paidOn} (not earned as of ${asOf})`
            : "Not Paid"}
        </Badge>
      </div>
      <dl className="mb-6 grid max-w-xl gap-2 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Recruiter</dt>
          <dd>
            <Link className="hover:underline" href={`/recruiters/${detail.recruiter.id}`}>
              {detail.recruiter.stage_name}
            </Link>
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Arrival</dt>
          <dd>{detail.record.arrived_on ?? "—"}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Hired</dt>
          <dd>{detail.record.hired_on ?? "—"}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Paid on</dt>
          <dd>{detail.paidOn ?? "—"}</dd>
        </div>
      </dl>

      <h2 className="mb-2 text-sm font-medium">Employment history</h2>
      {detail.episodes.length === 0 ? (
        <p className="mb-6 text-sm text-muted-foreground">No employment episodes yet. Recording a hire creates the first episode.</p>
      ) : (
        <div className="mb-6">
          <DenseTable>
            <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Started</th>
                <th className="px-3 py-2 font-medium">Ended</th>
              </tr>
            </thead>
            <tbody>
              {detail.episodes.map((episode) => (
                <tr key={episode.id} className="border-b last:border-0">
                  <td className="px-3 py-2">{episode.started_on}</td>
                  <td className="px-3 py-2">{episode.ended_on ?? "Open"}</td>
                </tr>
              ))}
            </tbody>
          </DenseTable>
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-3">
        <Card className="shadow-none">
          <CardHeader className="border-b">
            <CardTitle>Hire</CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <HireForm recordId={detail.record.id} disabled={detail.record.hired_on !== null} />
          </CardContent>
        </Card>
        <Card className="shadow-none">
          <CardHeader className="border-b">
            <CardTitle>End employment</CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <EndEmploymentForm recordId={detail.record.id} disabled={!hasOpenEpisode} />
          </CardContent>
        </Card>
        <Card className="shadow-none">
          <CardHeader className="border-b">
            <CardTitle>Record return</CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <ReturnForm personId={detail.person.id} recruiters={recruiters} />
          </CardContent>
        </Card>
        <Card className="shadow-none lg:col-span-3">
          <CardHeader className="border-b">
            <CardTitle>Drug Test + First Load bonus</CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <DrugTestFirstLoadPanel
              recordId={detail.record.id}
              recruiter={detail.recruiter}
              bonus={detail.drugTestFirstLoad}
            />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
