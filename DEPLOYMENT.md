# Deployment

This app is a Next.js server. Recruiting data and Slack event state live in the same process-local store. There is no Supabase project, SQL migration, or database RPC in this repository. Do not add a service-role key. The Slack route calls the existing recruiting operations in `src/lib/recruiting/memory-access.ts`.

Dashboard standings still come from the checked-in arrival log. A Slack arrival creates a statistical driver record. It does not change Hired, Paid, Active, bonus math, or the arrival-log standings.

The Slack app, Vercel environment, and Cloudflare rules described below are setup steps. Nothing in this repository has installed the Slack app or changed Cloudflare.

## Environment variables

Set these in the Vercel project, not in client code. None of the Slack values use the `NEXT_PUBLIC_` prefix.

| Variable | Required | Purpose |
| --- | --- | --- |
| `SLACK_SIGNING_SECRET` | Yes | Verifies the raw body of every Slack request. |
| `SLACK_TEAM_ID` | Yes | Workspace that is allowed to send events. A display name is not accepted. |
| `SLACK_CHANNEL_ID` | Yes | Channel that is allowed to send events. Resolve the ID in Slack; do not use `#new-lease-vozaci-update` as the identifier. |
| `SLACK_BOT_TOKEN` | To post and to backfill threads | Bot token (`xoxb-`) used only on the server. |
| `SLACK_RECORD_POLICY` | No | `auto` records an unambiguous event. `hold`, or any other value, leaves it pending until a mapped recruiter or an administrator confirms it. Default is `auto`. |
| `NEXT_PUBLIC_ORG_TIMEZONE` | For reporting dates | IANA timezone used to turn the Slack message timestamp into a calendar date. If it is empty, the event stays pending until someone sends `confirm date YYYY-MM-DD`. The webhook processing time is never used. |
| `ALLOWED_IPS` | Production dashboard | Unchanged office allowlist. It does not protect the Slack route. |
| `IP_HEADER_TRUST` | Non-Vercel hosts | Unchanged. Leave unset on Vercel. |

## Slack app

1. Create an app in the Slack workspace that owns `#new-lease-vozaci-update`.
2. Add a bot user. Do not request a user token.
3. Bot token scopes:
   - `channels:history` — receive public-channel messages and read thread replies.
   - `chat:write` — post one clarification or confirmation in the thread.
4. Subscribe the bot to the event `message.channels`.
5. Set the request URL to `https://<dashboard-host>/api/slack/events`.
6. Install the app into the workspace. Copy the bot token and the signing secret into Vercel.
7. Copy the workspace ID into `SLACK_TEAM_ID`.
8. In Slack, open the channel details and copy the channel ID into `SLACK_CHANNEL_ID`. Invite the bot to that channel. A bot cannot see a channel it has not joined.
9. If the channel is private, stop. This app does not subscribe to `message.groups` and does not request `groups:history`. Add those only after confirming the channel is private, and keep the channel ID check.

The URL verification challenge is answered only after the signature matches. A secret path is not the security control.

## Recruiter mapping

Slack user IDs are the identity. Display names are not.

1. Open Settings. The page is still behind the office allowlist.
2. When an unmapped user is mentioned or replies, the event stays `pending_attribution` and the user appears under Unmapped Slack users.
3. Link that ID to an existing recruiter, or mark it "Not a recruiter". Linking does not create a recruiter.
4. One Slack ID maps to one recruiter. A recruiter can have more than one Slack ID. Moving an ID stores the previous recruiter on the link and does not rewrite old driver records.
5. Deactivating a recruiter leaves the link in place. New events for that Slack user stay pending. Historical driver records keep the recruiter.

The recruiter page shows linked Slack IDs. It does not remove them on deactivation.

## How an event is recorded

The webhook accepts a message only when the team ID and channel ID match. It stores the Slack event ID and the parent message timestamp. The same event ID, a retry, or an edit of that parent message cannot create a second driver record, episode, Arrival, or bonus.

Attribution uses Slack user IDs from message blocks and `<@U…>` tokens, plus replies from mapped recruiters:

- One eligible mention, and no conflicting reply, selects that recruiter.
- No mention and exactly one eligible reply selects that recruiter.
- Several recruiters, or a mention that disagrees with a reply, stays pending.
- An unknown Slack user stays pending until an administrator maps the ID.
- A user marked "Not a recruiter" is ignored.
- The parent author is not a recruiter just because they posted. Display names, team hierarchy, and past habits are not used.

A confident first and last name links one existing person. Two people with that name, or a similar name, stay pending. Phone numbers are never used as a link. A brand-new confident name creates a person and an Arrival only after attribution is resolved.

The Arrival date is the calendar date of the parent Slack message in `NEXT_PUBLIC_ORG_TIMEZONE`, or a `confirm date` command. Hired, Paid, Active, and the drug-test/first-load bonus are not taken from Slack. A new Arrival has no hire date, no episode, and no bonus.

Returns call the existing return operation:

- Gap of 10 calendar days or less: same statistical record, new employment episode, original recruiter, original hire date, no new Arrival.
- Gap greater than 10 calendar days: new statistical record, the resolved recruiter, and a new Arrival. Hire date stays empty.
- No ended employment episode: the event stays pending. No overlapping episode is written.

`SLACK_RECORD_POLICY=hold` does not record until a mapped recruiter or Settings confirms the event.

## Resolving and correcting

In the thread, a mapped active recruiter can reply with exactly one of:

- `confirm recruiter <@U…>`
- `confirm driver First Last`
- `confirm date YYYY-MM-DD`
- `ignore`
- `correct recruiter <@U…>`
- `correct driver First Last`

`correct` works only on an unhired Arrival that has no employment episode and no bonus. A short return cannot be reassigned. A hired record, a bonus, and a hire date cannot be changed from Slack.

Settings can map users, resolve a pending event, retry a failed event, or ignore it. Ignore does not delete a record that was already written.

The bot posts one thread note per outcome. A retry does not post the same note again. If `SLACK_BOT_TOKEN` is empty, the event is still stored and nothing is posted.

## Cloudflare and the office allowlist

The Next.js proxy skips `/api/slack/events`. Every other path still uses `ALLOWED_IPS`. The route itself rejects a request unless the Slack signature matches and the timestamp is within five minutes. It also rate-limits signed requests.

That application exception is not enough if Cloudflare blocks Slack before the request reaches Vercel. Keep the dashboard host on the office allowlist, and add a WAF custom rule that skips only that rule when the host is the dashboard and the path is exactly `/api/slack/events`. Add a rate-limit rule on that path. Do not turn the allowlist off for the whole host, and do not put the dashboard on a public hostname to make Slack work.

A second hostname is safe only if it forwards that single path. A hostname that serves the rest of the app without the allowlist would expose the dashboard.

This repository does not create the Cloudflare rule.

## Vercel

Set the environment variables above for Production. Redeploy after changing them. Point the Slack request URL at the production host. Confirm `NEXT_PUBLIC_ORG_TIMEZONE` before expecting automatic reporting dates.

Slack events and the driver records they create are stored in a private Vercel Blob, `slack/state.json`, so Settings, Drivers, and the dashboard on any server see the same records. The October sheet remains the historical score. A processed Slack arrival adds one arrival point for that recruiter on the record's reporting date. Hired, Paid, and bonuses still do not come from Slack. The Blob store must be connected to the Vercel project or new arrivals stay invisible.

## Tests to run after setup

Automated coverage is `npm run test`. After the Slack app is installed, check these by hand:

- A signed URL verification challenge succeeds, and a bad signature does not.
- A message in another channel is ignored.
- One mention creates one Arrival and does not set Hired.
- The same Slack retry does not create a second Arrival.
- Two recruiter replies leave the thread pending.
- An unmapped mention appears on Settings and does not create a recruiter.
- A return 10 days after employment ended keeps the original record. A longer gap creates a new Arrival.
- A driver with no ended employment episode stays pending.
