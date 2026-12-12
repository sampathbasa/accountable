"""Sample data (plan 2.4).

`python -m backend.app.seed [--size large]` resets the local SQLite database at ACCOUNTABLE_DB
(default data/accountable.db). It never connects to DATABASE_URL, so it can't wipe the team's
data (decision 23). Every name here is invented.
"""

import argparse
import calendar
import random
import re
from datetime import date, datetime, time, timedelta
from typing import Any

from sqlalchemy import delete, func, insert, select
from sqlalchemy.engine import Connection, Engine

from . import clock, rules
from .db import activities, contacts, deals, make_engine, organizations, stage_changes
from .migrations import migrate
from .settings import local_database_path

RANDOM_SEED = 20261209

ORGANIZATIONS = [
    ("Ostrander Capital", "Financial services"),
    ("Pellham Insurance", "Financial services"),
    ("Copperline Bank", "Financial services"),
    ("Halberd Mutual", "Financial services"),
    ("Brightwater Health", "Healthcare"),
    ("Ridgeway Labs", "Healthcare"),
    ("Elmstead Clinics", "Healthcare"),
    ("Marlow Care Partners", "Healthcare"),
    ("Corvane Retail Group", "Retail"),
    ("Veloria Retail", "Retail"),
    ("Northgate Foods", "Retail"),
    ("Tidemark Outfitters", "Retail"),
    ("Meridale Manufacturing", "Manufacturing"),
    ("Saltmarsh Energy", "Manufacturing"),
    ("Graybrook Plastics", "Manufacturing"),
    ("Ashcombe Tooling", "Manufacturing"),
    ("Halvorsen Freight", "Logistics"),
    ("Kestrel Logistics", "Logistics"),
    ("Wexley Haulage", "Logistics"),
    ("Larkspur Academy", "Education"),
    ("Thornbury College", "Education"),
    ("Bramblewood Schools Trust", "Education"),
    ("Alder & Finch", "Professional services"),
    ("Fenwick & Doyle", "Professional services"),
    ("Quillon Advisory", "Professional services"),
]

ORGANIZATION_NOTES = [
    "Prefers quarterly invoicing. Finance sign-off needed above US$50k.",
    "Board meets monthly; decisions usually land the week after.",
    "Using a spreadsheet today. Keen to move before their audit.",
    "Two offices, one IT team. Security review is mandatory for new vendors.",
    "Came in through a referral from an existing customer.",
    "Budget resets in April. Procurement runs a three-quote process.",
    "Previous vendor contract ends in the spring.",
    "Small team, quick to decide. Wants a pilot before committing.",
    "Strict data residency rules. Ask about hosting early.",
    "Growing fast; hiring a second operations lead this year.",
    "Met at the regional trade show. Interested in reporting first.",
    "Head office handles all software purchasing.",
]

FIRST_NAMES = [
    "Amara",
    "Ben",
    "Chloe",
    "Daniel",
    "Elena",
    "Farid",
    "Grace",
    "Hugo",
    "Isla",
    "James",
    "Kavya",
    "Liam",
    "Maya",
    "Noah",
    "Olivia",
    "Priya",
    "Quentin",
    "Rosa",
    "Samuel",
    "Tara",
    "Usman",
    "Vera",
    "William",
    "Ximena",
    "Yusuf",
    "Zoe",
    "Aiden",
    "Bella",
    "Callum",
    "Dara",
    "Ethan",
    "Freya",
    "Gabriel",
    "Hannah",
    "Ivan",
    "Jasmine",
    "Kofi",
    "Leah",
    "Marcus",
    "Nadia",
]

LAST_NAMES = [
    "Ashworth",
    "Bellamy",
    "Carrow",
    "Delacroix",
    "Ellery",
    "Fairbairn",
    "Gallagher",
    "Hartigan",
    "Iverson",
    "Jardine",
    "Kowalczyk",
    "Lindqvist",
    "Mbeki",
    "Nakashima",
    "Okafor",
    "Penrose",
    "Quayle",
    "Rasmussen",
    "Sorensen",
    "Thackeray",
    "Underwood",
    "Varga",
    "Whitlock",
    "Yamada",
    "Zielinski",
    "Abernethy",
    "Brennan",
    "Castellano",
    "Dunmore",
    "Esposito",
    "Fitzgerald",
    "Greaves",
    "Holloway",
    "Ibarra",
    "Jansen",
    "Kirkland",
    "Lomax",
    "Moreau",
    "Nightingale",
    "Oduya",
]

JOB_TITLES = [
    "Head of Finance",
    "IT Director",
    "Operations Manager",
    "Procurement Lead",
    "Chief Operating Officer",
    "Finance Director",
    "Head of Sales Operations",
    "Systems Manager",
    "Commercial Director",
    "Head of Data",
    "Office Manager",
    "Programme Manager",
    "Head of Customer Service",
    "Supply Chain Manager",
    "Managing Partner",
    "Practice Manager",
]

DEAL_NAMES = [
    "Platform licence",
    "Reporting add-on",
    "Fleet analytics",
    "Data warehouse setup",
    "Annual renewal",
    "Forecasting module",
    "Onboarding package",
    "API integration",
    "Team expansion",
    "Dashboard rollout",
    "Inventory insights",
    "Compliance pack",
    "Support upgrade",
    "Multi-site licence",
    "Billing automation",
    "Customer portal",
    "Training programme",
    "Migration services",
    "Pilot project",
    "Analytics suite",
]

DESCRIPTIONS = {
    "note": [
        "Agreed the licence count. Legal review next week.",
        "They want a fixed price for the first year.",
        "Budget confirmed for this quarter.",
        "Security questionnaire returned. Two open questions on backups.",
        "Champion is moving teams; need a new sponsor.",
        "Competitor came in cheaper but slower to set up.",
        "Sent over the revised proposal with the volume discount.",
        "Asked for references from another customer in their industry.",
        "Decision pushed back until after their board meeting.",
        "Wants reporting live before the end of the quarter.",
    ],
    "call": [
        "Discovery call. Main pain is manual month-end reporting.",
        "Walked through pricing. Happy with the per-seat model.",
        "Demo for the operations team. Lots of questions on exports.",
        "Checked in on the pilot. Usage is up week on week.",
        "Call with procurement about payment terms.",
        "Intro call. Currently on spreadsheets, looking to switch.",
        "Talked through the rollout plan and training dates.",
        "Follow-up call on contract wording. Small changes only.",
    ],
    "email": [
        "Sent the proposal and the implementation timeline.",
        "Shared the case study they asked for.",
        "Emailed the security documents.",
        "Sent a summary of the demo and next steps.",
        "Replied with answers on data retention.",
        "Sent the order form for signature.",
        "Shared the pricing for the extra seats.",
        "Sent meeting notes and the draft contract.",
    ],
}

LARGE_PREFIXES = [
    "Ashford",
    "Birchley",
    "Calloway",
    "Dunholm",
    "Easton",
    "Foxhall",
    "Glenmore",
    "Harrowgate",
    "Inverleigh",
    "Juniper",
    "Kingsmere",
    "Lowther",
    "Millbrook",
    "Norbury",
    "Oakhurst",
    "Pendle",
    "Redmere",
    "Stonebridge",
    "Tarrant",
    "Westcombe",
]
LARGE_SUFFIXES = ["Systems", "Partners", "Supplies", "Group", "Services", "Works", "Holdings", "Trading"]

STAGE_ORDER = rules.FUNNEL_STAGES  # new, qualified, proposal, negotiation, won

# A row of the sample data, as a dict of column values.
Row = dict[str, Any]


def _slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]", "", name.lower())


def _stamp(d: date, minutes: int) -> str:
    return datetime.combine(d, time(minutes // 60, minutes % 60)).isoformat(timespec="seconds")


def _working_time(rng: random.Random, start: int = 8 * 60 + 30, end: int = 18 * 60) -> int:
    return rng.randrange(start, end + 1, 5)


def _month_date(rng: random.Random, month_key: str, today: date) -> date:
    year, month = int(month_key[:4]), int(month_key[5:])
    last_day = calendar.monthrange(year, month)[1]
    if (year, month) == (today.year, today.month):
        last_day = today.day
    return date(year, month, rng.randint(1, last_day))


def _phone(rng: random.Random) -> str:
    if rng.random() < 0.5:
        return f"+44 20 7946 0{rng.randint(0, 999):03d}"
    return f"+1 312 555 01{rng.randint(0, 99):02d}"


def _positions(deal_rows: list[Row]) -> None:
    """Open columns by close date soonest first; won and lost by newest close date first."""
    for stage in rules.STAGES:
        column = [d for d in deal_rows if d["stage"] == stage]
        if rules.is_open(stage):
            column.sort(key=lambda d: (d["close_date"] is None, d["close_date"] or "", d["id"]))
        else:
            column.sort(key=lambda d: (d["close_date"] or "", -d["id"]), reverse=True)
        for position, d in enumerate(column):
            d["position"] = position


def _history(
    rng: random.Random, path: list[str], last_day: date, last_minutes: int
) -> list[tuple[str | None, str, str]]:
    """Stage changes for a path of stages, the first being 'Added at'. Built backwards from the last."""
    stamps = []
    day, minutes = last_day, last_minutes
    for _ in path:
        stamps.append(_stamp(day, minutes))
        day -= timedelta(days=rng.randint(3, 20))
        minutes = _working_time(rng)
    stamps.reverse()
    rows = []
    previous = None
    for stage, at in zip(path, stamps):
        rows.append((previous, stage, at))
        previous = stage
    return rows


def build(today: date, size: str = "normal") -> dict[str, list[Row]]:
    rng = random.Random(RANDOM_SEED)
    orgs = _organizations(rng, today)
    contact_rows = _contacts(rng, today, orgs)
    by_org = _assign_statuses(rng, orgs, contact_rows)
    specs = _deal_specs(rng)
    deal_rows = _deals(rng, today, orgs, by_org, specs)
    open_deals = [d for d in deal_rows if rules.is_open(d["stage"])]
    _set_main_contacts(today, open_deals, contact_rows, by_org)
    history = _stage_history(rng, today, specs, open_deals)
    raw_activities = _deal_activities(rng, today, deal_rows)
    raw_activities += _contact_activities(rng, today, contact_rows)
    _add_follow_ups(rng, today, raw_activities)

    if size == "large":
        _add_large(rng, today, orgs, contact_rows, deal_rows, history, raw_activities)

    _positions(deal_rows)
    return {
        "organizations": orgs,
        "contacts": contact_rows,
        "deals": deal_rows,
        "stage_changes": _change_rows(history),
        "activities": _activity_rows(raw_activities),
    }


def _organizations(rng: random.Random, today: date) -> list[Row]:
    orgs = []
    for i, (name, industry) in enumerate(ORGANIZATIONS, start=1):
        created = _stamp(today - timedelta(days=rng.randint(450, 600)), _working_time(rng))
        orgs.append(
            {
                "id": i,
                "name": name,
                "website": f"{_slug(name)}.example",
                "industry": industry,
                "notes": rng.choice(ORGANIZATION_NOTES) if i % 2 == 1 else None,
                "created_at": created,
                "updated_at": created,
            }
        )
    return orgs


def _contacts(rng: random.Random, today: date, orgs: list[Row]) -> list[Row]:
    """Every organization has 2 to 5 contacts; 4 have no organization. Statuses come later."""
    per_org = {o["id"]: 2 for o in orgs}
    while sum(per_org.values()) < 76:
        org_id = rng.choice([o for o in per_org if per_org[o] < 5])
        per_org[org_id] += 1
    name_pairs = [(f, l) for f in FIRST_NAMES for l in LAST_NAMES]
    rng.shuffle(name_pairs)

    people: list[Row | None] = [org for org in orgs for _ in range(per_org[org["id"]])]
    people += [None] * 4
    return [_contact(rng, today, i, org, name_pairs[i - 1]) for i, org in enumerate(people, start=1)]


def _contact(rng: random.Random, today: date, contact_id: int, org: Row | None, name: tuple[str, str]) -> Row:
    first, last = name
    domain = org["website"] if org else rng.choice(["mailbox.example", "freelance.example"])
    org_created = (
        datetime.fromisoformat(org["created_at"]) if org else datetime.combine(today - timedelta(days=500), time(9))
    )
    created = _stamp((org_created + timedelta(days=rng.randint(0, 30))).date(), _working_time(rng))
    return {
        "id": contact_id,
        "name": f"{first} {last}",
        "email": f"{first.lower()}.{last.lower()}@{domain}" if rng.random() < 0.9 else None,
        "phone": _phone(rng) if rng.random() < 0.8 else None,
        "job_title": rng.choice(JOB_TITLES) if org and rng.random() < 0.9 else None,
        "organization_id": org["id"] if org else None,
        "status": None,
        "created_at": created,
        "updated_at": created,
    }


def _assign_statuses(rng: random.Random, orgs: list[Row], contact_rows: list[Row]) -> dict[int, list[Row]]:
    """30 lead, 20 qualified, 30 customer. Each organization has a customer, so its won deals
    have one to name as main contact. Returns each organization's contacts."""
    by_org: dict[int, list[Row]] = {o["id"]: [] for o in orgs}
    for c in contact_rows:
        if c["organization_id"] is not None:
            by_org[c["organization_id"]].append(c)
        else:
            c["status"] = "lead"
    rest = []
    for org_contacts in by_org.values():
        org_contacts[0]["status"] = "customer"
        rest += org_contacts[1:]
    rng.shuffle(rest)
    for c, status in zip(rest, ["customer"] * 5 + ["qualified"] * 20 + ["lead"] * 26):
        c["status"] = status
    return by_org


def _deal_specs(rng: random.Random) -> list[Row]:
    """What each deal will be: won in a month, lost after reaching a stage, or open and maybe late."""
    won_per_month = [2, 2, 3, 3, 3, 3, 3, 4, 4, 4, 4, 5]
    specs: list[Row] = [{"stage": "won", "month": m} for m, count in enumerate(won_per_month) for _ in range(count)]
    lost_from = ["new"] * 3 + ["qualified"] * 4 + ["proposal"] * 5 + ["negotiation"] * 3
    rng.shuffle(lost_from)
    specs += [{"stage": "lost", "month": i * 12 // 15, "reached": reached} for i, reached in enumerate(lost_from)]
    for stage, count in (("new", 7), ("qualified", 6), ("proposal", 7), ("negotiation", 5)):
        specs += [{"stage": stage, "late": k == 0} for k in range(count)]
    return specs


def _deals(
    rng: random.Random, today: date, orgs: list[Row], by_org: dict[int, list[Row]], specs: list[Row]
) -> list[Row]:
    """One deal per spec, every organization getting one before any gets two. Links each spec to its deal."""
    month_keys = rules.last_12_months(today)
    org_order = [o["id"] for o in orgs]
    rng.shuffle(org_order)
    deal_rows = []
    for i, spec in enumerate(specs, start=1):
        org_id = org_order[i - 1] if i <= len(org_order) else rng.choice(org_order)
        stage = spec["stage"]
        value, contact = _value_and_contact(rng, spec, by_org[org_id])
        close = _close_date(rng, spec, month_keys, today)
        deal = {
            "id": i,
            "name": rng.choice(DEAL_NAMES),
            "organization_id": org_id,
            "main_contact_id": contact["id"],
            "stage": stage,
            "value_cents": value * 100,
            "probability": rules.usual_probability(stage),
            "close_date": close.isoformat(),
            "position": 0,
        }
        deal_rows.append(deal)
        spec["deal"] = deal
    return deal_rows


def _value_and_contact(rng: random.Random, spec: Row, org_contacts: list[Row]) -> tuple[int, Row]:
    """Value in dollars. Won deals grow about 4% a month and have a customer as main contact."""
    if spec["stage"] == "won":
        value = round(rng.randint(300, 500) * 100 * 1.04 ** spec["month"] / 100) * 100
        return value, rng.choice([c for c in org_contacts if c["status"] == "customer"])
    return rng.randint(50, 2500) * 100, rng.choice(org_contacts)


def _close_date(rng: random.Random, spec: Row, month_keys: list[str], today: date) -> date:
    if spec["stage"] in rules.CLOSED_STAGES:
        return _month_date(rng, month_keys[spec["month"]], today)
    if spec["late"]:
        return today - timedelta(days=rng.randint(3, 20))
    return today + timedelta(days=rng.randint(5, 120))


def _set_main_contacts(
    today: date, open_deals: list[Row], contact_rows: list[Row], by_org: dict[int, list[Row]]
) -> None:
    """At least 3 open deals with a lead as main contact, and 2 open deals with none."""
    contacts_by_id = {c["id"]: c for c in contact_rows}
    no_contact = [d for d in open_deals if not rules.is_late(d["stage"], d["close_date"], today)][-2:]
    for d in no_contact:
        d["main_contact_id"] = None
    candidates = [d for d in open_deals if d not in no_contact]
    with_lead = [d for d in candidates if contacts_by_id[d["main_contact_id"]]["status"] == "lead"]
    for d in candidates:
        if len(with_lead) >= 4:
            break
        leads = [c for c in by_org[d["organization_id"]] if c["status"] == "lead"]
        if leads and d not in with_lead:
            d["main_contact_id"] = leads[0]["id"]
            with_lead.append(d)


def _stage_history(
    rng: random.Random, today: date, specs: list[Row], open_deals: list[Row]
) -> list[tuple[int, str | None, str, str]]:
    """Each deal's stage changes, which also set its created and updated times.
    Two open deals at qualified or proposal moved back one stage."""
    moved_back = [d for d in open_deals if d["stage"] in ("qualified", "proposal")][1:3]
    history: list[tuple[int, str | None, str, str]] = []
    for spec in specs:
        deal = spec["deal"]
        path = _stage_path(rng, spec, deal in moved_back)
        last_day, last_minutes = _last_change(rng, deal, today)
        changes = _history(rng, path, last_day, last_minutes)
        deal["created_at"] = changes[0][2]
        deal["updated_at"] = changes[-1][2]
        history += [(deal["id"], from_stage, to_stage, at) for from_stage, to_stage, at in changes]
    return history


def _stage_path(rng: random.Random, spec: Row, moved_back: bool) -> list[str]:
    """The stages a deal went through. Most start at new, some at qualified."""
    stage = spec["deal"]["stage"]
    reached = spec.get("reached", stage if stage != "lost" else "new")
    top = STAGE_ORDER.index(reached)
    start = 1 if top >= 1 and rng.random() < 0.2 else 0
    path = list(STAGE_ORDER[start : top + 1])
    if stage == "lost":
        path.append("lost")
    if moved_back:
        path += [STAGE_ORDER[top + 1], stage]
    return path


def _last_change(rng: random.Random, deal: Row, today: date) -> tuple[date, int]:
    """Closed deals moved on their close date, in working hours; open ones in the last month."""
    if deal["stage"] in rules.CLOSED_STAGES:
        return date.fromisoformat(deal["close_date"]), _working_time(rng, 9 * 60, 17 * 60 + 30)
    return today - timedelta(days=rng.randint(1, 30)), _working_time(rng)


def _deal_activities(rng: random.Random, today: date, deal_rows: list[Row]) -> list[Row]:
    """2 to 5 per deal, between its creation and its close.

    `open_or_contact` marks the activities a pending follow-up can go on; it isn't saved."""
    raw_activities = []
    for deal in deal_rows:
        start = datetime.fromisoformat(deal["created_at"]).date()
        end = (
            date.fromisoformat(deal["close_date"])
            if deal["stage"] in rules.CLOSED_STAGES
            else today - timedelta(days=1)
        )
        end = max(start, min(end, today))
        span = (end - start).days
        for _ in range(rng.choice([2, 2, 2, 2, 2, 2, 3, 3, 3, 4, 5])):
            kind = rng.choice(rules.ACTIVITY_TYPES)
            day = start + timedelta(days=rng.randint(0, span))
            raw_activities.append(
                {
                    "type": kind,
                    "contact_id": deal["main_contact_id"],
                    "deal_id": deal["id"],
                    "description": rng.choice(DESCRIPTIONS[kind]),
                    "occurred_at": _stamp(day, _working_time(rng)),
                    "follow_up_date": None,
                    "done": False,
                    "open_or_contact": rules.is_open(deal["stage"]),
                }
            )
    return raw_activities


def _contact_activities(rng: random.Random, today: date, contact_rows: list[Row]) -> list[Row]:
    """40 linked only to a contact, 30 of them to leads."""
    leads = [c for c in contact_rows if c["status"] == "lead"]
    others = [c for c in contact_rows if c["status"] != "lead"]
    raw_activities = []
    for k in range(40):
        person = rng.choice(leads if k < 30 else others)
        kind = rng.choice(rules.ACTIVITY_TYPES)
        day = today - timedelta(days=rng.randint(1, 120))
        raw_activities.append(
            {
                "type": kind,
                "contact_id": person["id"],
                "deal_id": None,
                "description": rng.choice(DESCRIPTIONS[kind]),
                "occurred_at": _stamp(day, _working_time(rng)),
                "follow_up_date": None,
                "done": False,
                "open_or_contact": True,
            }
        )
    return raw_activities


def _occurred_day(activity: Row) -> date:
    return date.fromisoformat(activity["occurred_at"][:10])


def _add_follow_ups(rng: random.Random, today: date, raw_activities: list[Row]) -> None:
    """5 overdue, 6 upcoming (one today), 4 later, and 12 done in the past."""
    cutoff = today - timedelta(days=11)
    pending_pool = [a for a in raw_activities if a["open_or_contact"] and _occurred_day(a) <= cutoff]
    for k, a in enumerate(rng.sample(pending_pool, 15)):
        a["follow_up_date"] = _pending_follow_up(rng, k, today).isoformat()
    done_pool = [
        a for a in raw_activities if a["follow_up_date"] is None and _occurred_day(a) <= today - timedelta(days=12)
    ]
    for a in rng.sample(done_pool, 12):
        a["follow_up_date"] = (_occurred_day(a) + timedelta(days=rng.randint(2, 10))).isoformat()
        a["done"] = True


def _pending_follow_up(rng: random.Random, k: int, today: date) -> date:
    """The k-th of the 15 pending follow-ups: 0-4 overdue, 5 today, 6-10 this week, 11-14 later."""
    if k < 5:
        return today - timedelta(days=rng.randint(1, 10))
    if k == 5:
        return today
    if k < 11:
        return today + timedelta(days=rng.randint(0, 7))
    return today + timedelta(days=rng.randint(8, 30))


def _activity_rows(raw_activities: list[Row]) -> list[Row]:
    raw_activities.sort(key=lambda a: a["occurred_at"])
    activity_rows = []
    for i, a in enumerate(raw_activities, start=1):
        a.pop("open_or_contact")
        activity_rows.append({"id": i, **a, "created_at": a["occurred_at"], "updated_at": a["occurred_at"]})
    return activity_rows


def _change_rows(history: list[tuple[int, str | None, str, str]]) -> list[Row]:
    history.sort(key=lambda h: (h[3], h[0]))
    return [
        {"id": i, "deal_id": d, "from_stage": f, "to_stage": t, "changed_at": at}
        for i, (d, f, t, at) in enumerate(history, start=1)
    ]


def _add_large(
    rng: random.Random,
    today: date,
    orgs: list[Row],
    contact_rows: list[Row],
    deal_rows: list[Row],
    history: list[tuple[int, str | None, str, str]],
    raw_activities: list[Row],
) -> None:
    """Generated records up to 100 organizations, 300 contacts, 200 deals and 1,000 activities."""
    names = [f"{p} {s}" for p in LARGE_PREFIXES for s in LARGE_SUFFIXES]
    rng.shuffle(names)
    industries = sorted({industry for _, industry in ORGANIZATIONS})
    new_orgs: list[Row] = []
    while len(orgs) < 100:
        name = names.pop()
        created = _stamp(today - timedelta(days=rng.randint(450, 600)), _working_time(rng))
        org = {
            "id": len(orgs) + 1,
            "name": name,
            "website": f"{_slug(name)}.example",
            "industry": rng.choice(industries),
            "notes": None,
            "created_at": created,
            "updated_at": created,
        }
        orgs.append(org)
        new_orgs.append(org)
    new_contacts: dict[int, list[Row]] = {o["id"]: [] for o in new_orgs}
    while len(contact_rows) < 300:
        org = rng.choice(new_orgs)
        first, last = rng.choice(FIRST_NAMES), rng.choice(LAST_NAMES)
        c = {
            "id": len(contact_rows) + 1,
            "name": f"{first} {last}",
            "email": f"{first.lower()}.{last.lower()}@{org['website']}",
            "phone": _phone(rng),
            "job_title": rng.choice(JOB_TITLES),
            "organization_id": org["id"],
            "status": rng.choice(rules.CONTACT_STATUSES),
            "created_at": org["created_at"],
            "updated_at": org["created_at"],
        }
        contact_rows.append(c)
        new_contacts[org["id"]].append(c)
    with_contacts = [o for o in new_orgs if new_contacts[o["id"]]]
    new_deals: list[Row] = []
    while len(deal_rows) < 200:
        org = rng.choice(with_contacts)
        contact = rng.choice(new_contacts[org["id"]])
        stage = rng.choice(rules.STAGES)
        if stage in rules.CLOSED_STAGES:
            close = today - timedelta(days=rng.randint(0, 330))
            if stage == "won":
                contact["status"] = "customer"
        else:
            close = today + timedelta(days=rng.randint(5, 120))
        created_day = min(close, today) - timedelta(days=rng.randint(10, 40))
        created = _stamp(created_day, _working_time(rng))
        moved = _stamp(created_day + timedelta(days=5), _working_time(rng))
        deal = {
            "id": len(deal_rows) + 1,
            "name": rng.choice(DEAL_NAMES),
            "organization_id": org["id"],
            "main_contact_id": contact["id"],
            "stage": stage,
            "value_cents": rng.randint(50, 2500) * 10000,
            "probability": rules.usual_probability(stage),
            "close_date": close.isoformat(),
            "position": 0,
            "created_at": created,
            "updated_at": moved if stage != "new" else created,
        }
        deal_rows.append(deal)
        new_deals.append(deal)
        history.append((deal["id"], None, "new", created))
        if stage != "new":
            history.append((deal["id"], "new", stage, moved))
    while len(raw_activities) < 1000:
        deal = rng.choice(new_deals)
        kind = rng.choice(rules.ACTIVITY_TYPES)
        day = datetime.fromisoformat(deal["created_at"]).date() + timedelta(days=rng.randint(0, 9))
        raw_activities.append(
            {
                "type": kind,
                "contact_id": deal["main_contact_id"],
                "deal_id": deal["id"],
                "description": rng.choice(DESCRIPTIONS[kind]),
                "occurred_at": _stamp(min(day, today), _working_time(rng)),
                "follow_up_date": None,
                "done": False,
                "open_or_contact": False,
            }
        )


TABLES_IN_INSERT_ORDER = (organizations, contacts, deals, stage_changes, activities)


def reset(engine: Engine, today: date, size: str = "normal") -> dict[str, int]:
    """Replaces every row with the sample data, in one transaction. Never deletes the file."""
    data = build(today, size)
    migrate(engine)
    with engine.begin() as conn:
        for table in reversed(TABLES_IN_INSERT_ORDER):
            conn.execute(delete(table))
        for table in TABLES_IN_INSERT_ORDER:
            conn.execute(insert(table), data[table.name])
        if conn.dialect.name == "postgresql":
            _move_id_sequences(conn)
    return counts(engine)


def _move_id_sequences(conn: Connection) -> None:
    """Postgres counts IDs itself, and doesn't notice the fixed IDs inserted above. Without this
    the next record added would get ID 1 and collide."""
    for table in TABLES_IN_INSERT_ORDER:
        highest = select(func.max(table.c.id)).scalar_subquery()
        sequence = func.pg_get_serial_sequence(table.name, "id")
        conn.execute(select(func.setval(sequence, func.coalesce(highest, 0) + 1, False)))


def counts(engine: Engine) -> dict[str, int]:
    with engine.connect() as conn:
        return {t.name: conn.execute(select(func.count()).select_from(t)).scalar_one() for t in TABLES_IN_INSERT_ORDER}


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Reset the Accountable database to the sample data.")
    parser.add_argument("--size", choices=["normal", "large"], default="normal")
    args = parser.parse_args(argv)
    path = local_database_path()
    engine = make_engine(path)
    result = reset(engine, clock.today(), args.size)
    engine.dispose()
    summary = ", ".join(f"{n} {name.replace('_', ' ')}" for name, n in result.items())
    print(f"Reset {path.resolve()} to the sample data: {summary}")


if __name__ == "__main__":
    main()
