import type { DepartmentRule, EnterpriseEmail } from "../types/workflow";

export const INITIAL_DEPARTMENTS: DepartmentRule[] = [
  {
    id: "dept-eng",
    name: "Engineering",
    leadName: "Devon Patel",
    leadEmail: "d.patel@northstar-ops.com",
    slaHours: 4,
    keywords: "production bug, API outage, latency, deployment, database, security patch, webhook",
  },
  {
    id: "dept-fin",
    name: "Finance",
    leadName: "Rachel Cho",
    leadEmail: "r.cho@northstar-ops.com",
    slaHours: 24,
    keywords: "invoice, wire transfer, budget approval, Q4 audit, vendor payment, tax filing, PO",
  },
  {
    id: "dept-it",
    name: "IT Operations",
    leadName: "Marcus Vance",
    leadEmail: "m.vance@northstar-ops.com",
    slaHours: 8,
    keywords: "SSO, Okta, VPN, laptop provisioning, access permissions, security certificate, license",
  },
  {
    id: "dept-legal",
    name: "Legal",
    leadName: "Claire Moreau",
    leadEmail: "c.moreau@northstar-ops.com",
    slaHours: 48,
    keywords: "MSA, DPA, redlines, NDA, compliance, GDPR, vendor contract, SOC 2",
  },
  {
    id: "dept-hr",
    name: "Human Resources",
    leadName: "Hannah Lindqvist",
    leadEmail: "h.lindqvist@northstar-ops.com",
    slaHours: 24,
    keywords: "onboarding, offer letter, benefits, contractor extension, payroll, performance review",
  },
  {
    id: "dept-cs",
    name: "Customer Success",
    leadName: "Tomasz Nowak",
    leadEmail: "t.nowak@northstar-ops.com",
    slaHours: 12,
    keywords: "enterprise renewal, QBR, churn risk, client escalation, onboarding workshop, SLA credit",
  },
];

export const INITIAL_EMAILS: EnterpriseEmail[] = [
  {
    id: "EM-4091",
    senderName: "Priya Krishnan",
    senderEmail: "p.krishnan@meridianbank.io",
    recipient: "ops-intake@northstar-ops.com",
    subject: "URGENT: EU Settlement Webhook Returning 502 Errors Since 07:40 UTC",
    receivedAt: "2026-12-01T16:15:00Z",
    source: "Inbound Queue",
    body: `Hi Team,

Starting at 07:40 UTC this morning, our EU payment reconciliation service began receiving HTTP 502 Bad Gateway responses from your /v2/webhooks/settlement endpoint. Roughly 380 automated batch payouts are currently queued and retrying.

Our clearing window closes at 17:00 UTC tomorrow (December 2, 2026). If payouts are not settled before cutoff, we will trigger a regulatory delay notice with our partner bank.

Could Engineering immediately inspect the EU-West ingress gateway, confirm whether last night's TLS rotation broke mutual auth, and share an incident bridge link within the next two hours?

Thanks,
Priya Krishnan
VP of Payment Operations, Meridian Bank`,
    workflow: {
      taskTitle: "Resolve EU settlement webhook 502 errors before clearing cutoff",
      summary:
        "Meridian Bank reports HTTP 502 failures on /v2/webhooks/settlement since 07:40 UTC, blocking 380 batch payouts ahead of a Dec 2 regulatory clearing deadline.",
      category: "Problem / Incident",
      priority: "Critical",
      priorityReason:
        "Active production outage blocking 380 enterprise payouts with a regulatory penalty cutoff on Dec 2 at 17:00 UTC.",
      deadline: "2026-12-02",
      deadlineLabel: "Dec 2, 2026 · 17:00 UTC",
      department: "Engineering",
      assignee: "Devon Patel",
      actionItems: [
        {
          id: "ai-1",
          text: "Inspect EU-West ingress gateway logs for HTTP 502 traces since 07:40 UTC",
          done: true,
        },
        {
          id: "ai-2",
          text: "Verify whether overnight TLS certificate rotation broke mutual authentication",
          done: false,
        },
        {
          id: "ai-3",
          text: "Open an incident bridge and send join link to Priya Krishnan within 2 hours",
          done: false,
        },
        {
          id: "ai-4",
          text: "Confirm backlog replay for all 380 queued batch payouts before 17:00 UTC cutoff",
          done: false,
        },
      ],
      blockersOrRisks: [
        "Regulatory delay notice triggered if payouts miss the Dec 2 17:00 UTC bank clearing window.",
        "Mutual TLS rollback may require coordinated certificate pinning update on client side.",
      ],
      keyPhrases: [
        "HTTP 502 Bad Gateway responses",
        "clearing window closes at 17:00 UTC tomorrow",
        "last night's TLS rotation broke mutual auth",
      ],
      extractedAt: "2026-12-01T16:17:00Z",
      status: "In Progress",
      approved: true,
    },
  },
  {
    id: "EM-4092",
    senderName: "Daniela Reyes",
    senderEmail: "d.reyes@apexlogistics.com",
    recipient: "ops-intake@northstar-ops.com",
    subject: "Redlines on Enterprise MSA & Data Processing Addendum — Signature Target Dec 4",
    receivedAt: "2026-12-01T14:50:00Z",
    source: "Inbound Queue",
    body: `Hello Northstar Legal & Account Team,

Attached are our final counsel redlines on the 3-year Enterprise Master Services Agreement ($420K ARR) and the EU/UK Data Processing Addendum.

Only two clauses remain open:
1. Section 9.2 liability cap adjustment for data breaches (we proposed 2x annual fees).
2. Annex II sub-processor notification lead time (extending from 15 days to 30 days).

Our CFO needs the fully countersigned packet by Friday, December 4 at 5:00 PM EST so we can lock Q4 budget allocation before fiscal freeze. Please review and confirm whether Claire's team can turn around clean execution copies by Thursday afternoon.

Best regards,
Daniela Reyes
Director of Strategic Procurement, Apex Logistics`,
    workflow: {
      taskTitle: "Review Apex Logistics MSA and DPA redlines for signature",
      summary:
        "Apex Logistics returned final redlines on a $420K ARR contract with two open clauses requiring Legal review ahead of a Dec 4 Q4 fiscal freeze.",
      category: "Approval Request",
      priority: "High",
      priorityReason:
        "High-value $420K ARR enterprise deal at risk of slipping past customer Q4 budget freeze on December 4.",
      deadline: "2026-12-04",
      deadlineLabel: "Dec 4, 2026 · 5:00 PM EST",
      department: "Legal",
      assignee: "Claire Moreau",
      actionItems: [
        {
          id: "ai-201",
          text: "Review Section 9.2 proposed 2x annual fee liability cap for data breaches",
          done: true,
        },
        {
          id: "ai-202",
          text: "Confirm operational feasibility of 30-day Annex II sub-processor notice period",
          done: false,
        },
        {
          id: "ai-203",
          text: "Deliver clean execution copies to Daniela Reyes by Thursday, Dec 3 afternoon",
          done: false,
        },
      ],
      blockersOrRisks: [
        "Customer fiscal budget freeze takes effect after 5:00 PM EST on Dec 4.",
      ],
      keyPhrases: [
        "final counsel redlines on the 3-year Enterprise",
        "fully countersigned packet by Friday, December 4",
        "lock Q4 budget allocation before fiscal freeze",
      ],
      extractedAt: "2026-12-01T14:52:00Z",
      status: "Pending Triage",
      approved: true,
    },
  },
  {
    id: "EM-4093",
    senderName: "Owen Gallagher",
    senderEmail: "o.gallagher@northstar-ops.com",
    recipient: "ops-intake@northstar-ops.com",
    subject: "Q4 AWS Reserved Instance True-Up Invoice #INV-88412 Requires Approval",
    receivedAt: "2026-12-01T11:30:00Z",
    source: "Inbound Queue",
    body: `Hi Finance,

Cloud Infrastructure received the Q4 AWS Reserved Instance true-up invoice (#INV-88412) totaling $68,450.00. This reflects the 14 additional GPU inference nodes approved in October for the enterprise launch.

Payment terms are Net-15, making the final settlement date December 10, 2026. Please reconcile the cost-center split (65% Core Platform, 35% R&D), issue Purchase Order PO-2026-1194, and queue the ACH remittance before the end of next week.

Regards,
Owen Gallagher
Infrastructure Engineering Manager`,
    workflow: {
      taskTitle: "Reconcile and approve AWS Q4 true-up invoice #INV-88412",
      summary:
        "Approve $68,450.00 AWS Reserved Instance true-up invoice split across Core Platform (65%) and R&D (35%) and schedule ACH payment before Dec 10.",
      category: "Deadline Deliverable",
      priority: "Medium",
      priorityReason:
        "Standard Net-15 vendor settlement with clear budget pre-approval and nine days remaining before due date.",
      deadline: "2026-12-10",
      deadlineLabel: "Dec 10, 2026",
      department: "Finance",
      assignee: "Rachel Cho",
      actionItems: [
        {
          id: "ai-301",
          text: "Verify October approval record for 14 additional GPU inference nodes",
          done: true,
        },
        {
          id: "ai-302",
          text: "Allocate invoice #INV-88412: 65% Core Platform / 35% R&D cost centers",
          done: true,
        },
        {
          id: "ai-303",
          text: "Issue PO-2026-1194 and schedule $68,450.00 ACH transfer before Dec 10",
          done: false,
        },
      ],
      blockersOrRisks: [],
      keyPhrases: [
        "true-up invoice (#INV-88412) totaling $68,450.00",
        "final settlement date December 10, 2026",
        "reconcile the cost-center split",
      ],
      extractedAt: "2026-12-01T11:34:00Z",
      status: "In Progress",
      approved: true,
    },
  },
  {
    id: "EM-4094",
    senderName: "Nadia Benali",
    senderEmail: "n.benali@northstar-ops.com",
    recipient: "ops-intake@northstar-ops.com",
    subject: "New Hire Equipment & Okta Provisioning — 4 Senior Analysts Starting Monday Dec 7",
    receivedAt: "2026-12-01T17:42:00Z",
    source: "Inbound Queue",
    body: `Hi IT & Operations,

We have four Senior Data Analysts joining the Risk Analytics team on Monday, December 7, 2026 (three in Chicago, one remote in Austin).

Please complete the following before Friday, December 4 at 3:00 PM CST so laptops arrive in time:
- Ship 4x MacBook Pro 16" (32GB RAM) with MDM enrollment pre-configured.
- Provision Okta SSO accounts, Snowflake read-write warehouse roles, and GitHub Enterprise seats.
- Send Austin courier tracking details directly to me so I can confirm residential delivery with the candidate.

Note: The Austin hire has not yet returned their signed NDA, so hold Snowflake production credentials until Legal confirms receipt.

Thanks,
Nadia Benali
Talent Operations Partner`,
    workflow: null,
  },
  {
    id: "EM-4095",
    senderName: "Kenji Takahashi",
    senderEmail: "k.takahashi@kestrelhealth.org",
    recipient: "ops-intake@northstar-ops.com",
    subject: "Renewal Risk: Executive QBR Deck & HIPAA Audit Attestation Needed Before Dec 5 Board Call",
    receivedAt: "2026-12-01T18:05:00Z",
    source: "Inbound Queue",
    body: `Hi Northstar Team,

Our Board Compliance Committee is meeting on Saturday morning (December 6) to vote on renewing our $290K annual platform subscription. Ahead of that session, our CIO asked me to assemble our QBR adoption metrics alongside your updated 2026 SOC 2 Type II bridge letter and HIPAA BAA attestation.

Because we need 24 hours to package the board binder, please send both compliance documents and the Q4 utilization summary by Friday, December 5 at 12:00 PM PST.

Also, our clinical ops lead flagged that two hospital sites still haven't received the new role-based dashboard training promised last month — let's include a concrete December schedule in the QBR deck so renewal stays on track.

Best,
Kenji Takahashi
Director of Clinical Systems, Kestrel Health`,
    workflow: null,
  },
  {
    id: "EM-4096",
    senderName: "Samira Al-Mansoor",
    senderEmail: "s.almansoor@northstar-ops.com",
    recipient: "ops-intake@northstar-ops.com",
    subject: "Contractor Extension Approval Needed: Lead UX Researcher Through Q1 2027",
    receivedAt: "2026-12-01T18:24:00Z",
    source: "Inbound Queue",
    body: `Hello HR Team,

Elena Rostova's current independent contractor agreement expires on December 18, 2026. She is leading the mobile workflow usability validation study and we need to extend her statement of work through March 31, 2027 at the same $135/hr rate (capped at 30 hours/week).

VP of Product already signed off on the headcount budget last week. Could HR prepare the contract addendum, confirm updated W-8BEN compliance documentation on file, and send it for DocuSign by Wednesday, December 9 so there is no lapse in system access?

Appreciate the help,
Samira Al-Mansoor
Director of Product Design`,
    workflow: null,
  },
];

export const SAMPLE_TEMPLATES = [
  {
    label: "Production Outage Escalation",
    senderName: "Victor Lindholm",
    senderEmail: "v.lindholm@nordicgrid.eu",
    subject: "P1 Incident: SSO Login Loop Blocking 400+ Field Technicians",
    body: `Team,

All SAML SSO logins for our Nordic region tenants have been stuck in an infinite redirect loop since 09:15 CET. Over 400 field technicians cannot access dispatch tickets.

Our SLA requires mitigation within 3 hours (by 12:15 CET today). Please assign Engineering and IT Operations immediately to inspect the identity provider assertion expiry and confirm temporary break-glass admin access.

Victor Lindholm
Head of Field Operations, NordicGrid`,
  },
  {
    label: "Vendor Invoice & Audit Request",
    senderName: "Beatrice Okafor",
    senderEmail: "b.okafor@deloitte-audit.example",
    subject: "Action Required: Q4 Revenue Recognition Sample Pull Due Dec 8",
    body: `Good afternoon,

As part of the FY2026 annual financial audit, please upload signed customer order forms, billing schedules, and bank remittance proofs for the 18 enterprise contracts listed in Portal Batch #A-44.

All files must be uploaded to the encrypted audit room by Tuesday, December 8 at 6:00 PM EST to stay on schedule for the December 15 Audit Committee readout.

Regards,
Beatrice Okafor
Senior Audit Manager`,
  },
  {
    label: "HR Onboarding & Security Clearance",
    senderName: "Carlos Mendez",
    senderEmail: "c.mendez@northstar-ops.com",
    subject: "Urgent Offboarding Checklist — Departing Senior DevOps Engineer Effective Dec 3",
    body: `Hi HR and IT Security,

Please initiate standard voluntary offboarding for Jordan Pierce (Senior DevOps Engineer), whose final day is Thursday, December 3, 2026 at 5:00 PM EST.

Required actions:
1. Revoke AWS root/IAM, GitHub organization admin, and VPN certificates at exactly 5:00 PM EST on Dec 3.
2. Issue final paycheck calculation including unused PTO payout and COBRA notice.
3. Ship prepaid return box for corporate MacBook Pro and hardware YubiKeys.

Thanks,
Carlos Mendez
VP of Engineering`,
  },
];
