"""Sample data (plan 2.4).

`python -m backend.app.seed [--size large]` resets the database at ACCOUNTABLE_DB
(default data/accountable.db). Every name here is invented.
"""

import argparse
import calendar
import random
import re
from datetime import date, datetime, time, timedelta

from sqlalchemy import delete, func, insert, select
from sqlalchemy.engine import Engine

from . import clock, rules
from .db import activities, contacts, create_tables, deals, make_engine, organizations, stage_changes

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
    "Amara", "Ben", "Chloe", "Daniel", "Elena", "Farid", "Grace", "Hugo", "Isla", "James",
    "Kavya", "Liam", "Maya", "Noah", "Olivia", "Priya", "Quentin", "Rosa", "Samuel", "Tara",
    "Usman", "Vera", "William", "Ximena", "Yusuf", "Zoe", "Aiden", "Bella", "Callum", "Dara",
    "Ethan", "Freya", "Gabriel", "Hannah", "Ivan", "Jasmine", "Kofi", "Leah", "Marcus", "Nadia",
]

LAST_NAMES = [
    "Ashworth", "Bellamy", "Carrow", "Delacroix", "Ellery", "Fairbairn", "Gallagher", "Hartigan",
    "Iverson", "Jardine", "Kowalczyk", "Lindqvist", "Mbeki", "Nakashima", "Okafor", "Penrose",
    "Quayle", "Rasmussen", "Sorensen", "Thackeray", "Underwood", "Varga", "Whitlock", "Yamada",
    "Zielinski", "Abernethy", "Brennan", "Castellano", "Dunmore", "Esposito", "Fitzgerald",
    "Greaves", "Holloway", "Ibarra", "Jansen", "Kirkland", "Lomax", "Moreau", "Nightingale", "Oduya",
]

JOB_TITLES = [
    "Head of Finance", "IT Director", "Operations Manager", "Procurement Lead", "Chief Operating Officer",
    "Finance Director", "Head of Sales Operations", "Systems Manager", "Commercial Director",
    "Head of Data", "Office Manager", "Programme Manager", "Head of Customer Service",
    "Supply Chain Manager", "Managing Partner", "Practice Manager",
]

DEAL_NAMES = [
    "Platform licence", "Reporting add-on", "Fleet analytics", "Data warehouse setup", "Annual renewal",
    "Forecasting module", "Onboarding package", "API integration", "Team expansion", "Dashboard rollout",
    "Inventory insights", "Compliance pack", "Support upgrade", "Multi-site licence", "Billing automation",
    "Customer portal", "Training programme", "Migration services", "Pilot project", "Analytics suite",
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
    "Ashford", "Birchley", "Calloway", "Dunholm", "Easton", "Foxhall", "Glenmore", "Harrowgate",
    "Inverleigh", "Juniper", "Kingsmere", "Lowther", "Millbrook", "Norbury", "Oakhurst", "Pendle",
    "Redmere", "Stonebridge", "Tarrant", "Westcombe",
]
LARGE_SUFFIXES = ["Systems", "Partners", "Supplies", "Group", "Services", "Works", "Holdings", "Trading"]

STAGE_ORDER = rules.FUNNEL_STAGES  # new, qualified, proposal, negotiation, won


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


def _positions(deal_rows: list[dict]) -> None:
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


def build(today: date, size: str = "normal") -> dict[str, list[dict]]:
    rng = random.Random(RANDOM_SEED)
    month_keys = rules.last_12_months(today)

    # Organizations ------------------------------------------------------------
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

    # Contacts: every organization has 2 to 5; 4 have no organization -------------
    per_org = {o["id"]: 2 for o in orgs}
    while sum(per_org.values()) < 76:
        org_id = rng.choice([o for o in per_org if per_org[o] < 5])
        per_org[org_id] += 1
    name_pairs = [(f, l) for f in FIRST_NAMES for l in LAST_NAMES]
    rng.shuffle(name_pairs)

    people = []
    for org in orgs:
        for _ in range(per_org[org["id"]]):
            people.append(org)
    people += [None] * 4

    contact_rows = []
    for i, org in enumerate(people, start=1):
        first, last = name_pairs[i - 1]
        domain = org["website"] if org else rng.choice(["mailbox.example", "freelance.example"])
        org_created = datetime.fromisoformat(org["created_at"]) if org else datetime.combine(
            today - timedelta(days=500), time(9)
        )
        created = _stamp((org_created + timedelta(days=rng.randint(0, 30))).date(), _working_time(rng))
        contact_rows.append(
            {
                "id": i,
                "name": f"{first} {last}",
                "email": f"{first.lower()}.{last.lower()}@{domain}" if rng.random() < 0.9 else None,
                "phone": _phone(rng) if rng.random() < 0.8 else None,
                "job_title": rng.choice(JOB_TITLES) if org and rng.random() < 0.9 else None,
                "organization_id": org["id"] if org else None,
                "status": None,
                "created_at": created,
                "updated_at": created,
            }
        )

    # Statuses: 30 lead, 20 qualified, 30 customer. Each organization has a customer,
    # so its won deals have one to name as main contact.
    by_org: dict[int, list[dict]] = {o["id"]: [] for o in orgs}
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

    # Deals --------------------------------------------------------------------
    specs = []
    won_per_month = [2, 2, 3, 3, 3, 3, 3, 4, 4, 4, 4, 5]
    for m, count in enumerate(won_per_month):
        for _ in range(count):
            specs.append({"stage": "won", "month": m})
    lost_from = ["new"] * 3 + ["qualified"] * 4 + ["proposal"] * 5 + ["negotiation"] * 3
    rng.shuffle(lost_from)
    for i, reached in enumerate(lost_from):
        specs.append({"stage": "lost", "month": i * 12 // 15, "reached": reached})
    for stage, count in (("new", 7), ("qualified", 6), ("proposal", 7), ("negotiation", 5)):
        for k in range(count):
            specs.append({"stage": stage, "late": k == 0})

    org_order = [o["id"] for o in orgs]
    rng.shuffle(org_order)
    deal_rows = []
    history: list[tuple[int, str | None, str, str]] = []
    open_specs = []
    for i, spec in enumerate(specs, start=1):
        org_id = org_order[i - 1] if i <= len(org_order) else rng.choice(org_order)
        stage = spec["stage"]
        if stage == "won":
            value = round(rng.randint(300, 500) * 100 * 1.04 ** spec["month"] / 100) * 100
            contact = rng.choice([c for c in by_org[org_id] if c["status"] == "customer"])
        else:
            value = rng.randint(50, 2500) * 100
            contact = rng.choice(by_org[org_id])
        if stage in rules.CLOSED_STAGES:
            close = _month_date(rng, month_keys[spec["month"]], today)
        elif spec["late"]:
            close = today - timedelta(days=rng.randint(3, 20))
        else:
            close = today + timedelta(days=rng.randint(5, 120))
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
        if rules.is_open(stage):
            open_specs.append(deal)
        spec["deal"] = deal

    # At least 3 open deals with a lead as main contact, and 2 open deals with none.
    contacts_by_id = {c["id"]: c for c in contact_rows}
    no_contact = [d for d in open_specs if not rules.is_late(d["stage"], d["close_date"], today)][-2:]
    for d in no_contact:
        d["main_contact_id"] = None
    candidates = [d for d in open_specs if d not in no_contact]
    with_lead = [d for d in candidates if contacts_by_id[d["main_contact_id"]]["status"] == "lead"]
    for d in candidates:
        if len(with_lead) >= 4:
            break
        leads = [c for c in by_org[d["organization_id"]] if c["status"] == "lead"]
        if leads and d not in with_lead:
            d["main_contact_id"] = leads[0]["id"]
            with_lead.append(d)

    # Stage history. Two open deals at qualified or proposal moved back one stage.
    moved_back = [d for d in open_specs if d["stage"] in ("qualified", "proposal")][1:3]
    for spec in specs:
        deal = spec["deal"]
        stage = deal["stage"]
        reached = spec.get("reached", stage if stage != "lost" else "new")
        top = STAGE_ORDER.index(reached)
        start = 1 if top >= 1 and rng.random() < 0.2 else 0
        path = list(STAGE_ORDER[start : top + 1])
        if stage == "lost":
            path.append("lost")
        if deal in moved_back:
            path += [STAGE_ORDER[top + 1], stage]
        if stage in rules.CLOSED_STAGES:
            last_day = date.fromisoformat(deal["close_date"])
            last_minutes = _working_time(rng, 9 * 60, 17 * 60 + 30)
        else:
            last_day = today - timedelta(days=rng.randint(1, 30))
            last_minutes = _working_time(rng)
        changes = _history(rng, path, last_day, last_minutes)
        deal["created_at"] = changes[0][2]
        deal["updated_at"] = changes[-1][2]
        for from_stage, to_stage, at in changes:
            history.append((deal["id"], from_stage, to_stage, at))

    # Activities: 2 to 5 per deal, plus about 40 linked only to a contact ----------
    raw_activities = []
    for deal in deal_rows:
        start = datetime.fromisoformat(deal["created_at"]).date()
        end = date.fromisoformat(deal["close_date"]) if deal["stage"] in rules.CLOSED_STAGES else today - timedelta(days=1)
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
    leads = [c for c in contact_rows if c["status"] == "lead"]
    others = [c for c in contact_rows if c["status"] != "lead"]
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

    # Follow-ups: 5 overdue, 6 upcoming (one today), 4 later, 12 done in the past.
    def occurred_day(a):
        return date.fromisoformat(a["occurred_at"][:10])

    cutoff = today - timedelta(days=11)
    pending_pool = [a for a in raw_activities if a["open_or_contact"] and occurred_day(a) <= cutoff]
    pending = rng.sample(pending_pool, 15)
    for k, a in enumerate(pending):
        if k < 5:
            a["follow_up_date"] = (today - timedelta(days=rng.randint(1, 10))).isoformat()
        elif k == 5:
            a["follow_up_date"] = today.isoformat()
        elif k < 11:
            a["follow_up_date"] = (today + timedelta(days=rng.randint(0, 7))).isoformat()
        else:
            a["follow_up_date"] = (today + timedelta(days=rng.randint(8, 30))).isoformat()
    done_pool = [a for a in raw_activities if a["follow_up_date"] is None and occurred_day(a) <= today - timedelta(days=12)]
    for a in rng.sample(done_pool, 12):
        a["follow_up_date"] = (occurred_day(a) + timedelta(days=rng.randint(2, 10))).isoformat()
        a["done"] = True

    if size == "large":
        _add_large(rng, today, orgs, contact_rows, deal_rows, history, raw_activities)

    _positions(deal_rows)

    raw_activities.sort(key=lambda a: a["occurred_at"])
    activity_rows = []
    for i, a in enumerate(raw_activities, start=1):
        a.pop("open_or_contact")
        activity_rows.append({"id": i, **a, "created_at": a["occurred_at"], "updated_at": a["occurred_at"]})

    history.sort(key=lambda h: (h[3], h[0]))
    change_rows = [
        {"id": i, "deal_id": d, "from_stage": f, "to_stage": t, "changed_at": at}
        for i, (d, f, t, at) in enumerate(history, start=1)
    ]

    return {
        "organizations": orgs,
        "contacts": contact_rows,
        "deals": deal_rows,
        "stage_changes": change_rows,
        "activities": activity_rows,
    }


def _add_large(rng, today, orgs, contact_rows, deal_rows, history, raw_activities) -> None:
    """Generated records up to 100 organizations, 300 contacts, 200 deals and 1,000 activities."""
    names = [f"{p} {s}" for p in LARGE_PREFIXES for s in LARGE_SUFFIXES]
    rng.shuffle(names)
    industries = sorted({industry for _, industry in ORGANIZATIONS})
    new_orgs = []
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
    new_contacts: dict[int, list[dict]] = {o["id"]: [] for o in new_orgs}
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
    new_deals = []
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
    create_tables(engine)
    with engine.begin() as conn:
        for table in reversed(TABLES_IN_INSERT_ORDER):
            conn.execute(delete(table))
        for table in TABLES_IN_INSERT_ORDER:
            conn.execute(insert(table), data[table.name])
    return counts(engine)


def counts(engine: Engine) -> dict[str, int]:
    with engine.connect() as conn:
        return {
            t.name: conn.execute(select(func.count()).select_from(t)).scalar_one() for t in TABLES_IN_INSERT_ORDER
        }


def main(argv: list[str] | None = None) -> None:
    from .main import database_path

    parser = argparse.ArgumentParser(description="Reset the Accountable database to the sample data.")
    parser.add_argument("--size", choices=["normal", "large"], default="normal")
    args = parser.parse_args(argv)
    path = database_path()
    engine = make_engine(path)
    result = reset(engine, clock.today(), args.size)
    engine.dispose()
    summary = ", ".join(f"{n} {name.replace('_', ' ')}" for name, n in result.items())
    print(f"Reset {path.resolve()} to the sample data: {summary}")


if __name__ == "__main__":
    main()
