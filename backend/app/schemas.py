"""Request models and the 422 error messages (plan 2.3.2 and 2.3.4)."""

import re
from datetime import date, datetime
from typing import Annotated, Literal, Optional

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, Field, StrictBool, StrictInt

from .rules import MAX_VALUE_CENTS

DATE_MESSAGE = "Enter a date like 9 Dec 2026"
EMAIL_MESSAGE = "Enter an email address like name@company.com"

# MESSAGES[record][field] = (first, second). The first is for missing, blank or the wrong
# type; the second for too long or out of range.
MESSAGES: dict[str, dict[str, tuple[str, str]]] = {
    "organization": {
        "name": ("Enter a name for the organization", "Keep the name to 200 characters"),
        "website": ("Keep the website to 200 characters",) * 2,
        "industry": ("Keep the industry to 100 characters",) * 2,
        "notes": ("Keep the notes to 5,000 characters",) * 2,
    },
    "contact": {
        "name": ("Enter a name for the contact",) * 2,
        "email": (EMAIL_MESSAGE,) * 2,
        "phone": ("Keep the phone number to 50 characters",) * 2,
        "job_title": ("Keep the job title to 200 characters",) * 2,
        "organization_id": ("Choose an organization from the list",) * 2,
        "status": ("Choose a status",) * 2,
    },
    "deal": {
        "name": ("Enter a name for the deal",) * 2,
        "organization_id": ("Choose the organization for this deal",) * 2,
        "main_contact_id": ("Choose a contact from the list",) * 2,
        "stage": ("Choose a stage",) * 2,
        "value_cents": ("Enter the deal's value in US dollars", "Keep the value to US$1,000,000,000"),
        "probability": ("Enter a probability from 0 to 100",) * 2,
        "close_date": (DATE_MESSAGE,) * 2,
        "index": ("Choose a place in the column",) * 2,
    },
    "activity": {
        "type": ("Choose note, call or email",) * 2,
        "contact_id": ("Choose a contact or a deal",) * 2,
        "deal_id": ("Choose a contact or a deal",) * 2,
        "description": ("Describe what happened",) * 2,
        "occurred_at": ("Enter when it happened",) * 2,
        "follow_up_date": (DATE_MESSAGE,) * 2,
        "done": ("Choose whether it's done",) * 2,
    },
}

RECORD_BY_PATH = {
    "organizations": "organization",
    "contacts": "contact",
    "deals": "deal",
    "activities": "activity",
}

RANGE_ERRORS = {
    "string_too_long",
    "too_long",
    "less_than_equal",
    "greater_than_equal",
    "less_than",
    "greater_than",
}


class ApiValidationError(Exception):
    """A check the route makes itself, reported in the same shape as a failed model check."""

    def __init__(self, field: str, message: str):
        self.field = field
        self.message = message


def field_error(field: str, message: str) -> None:
    raise ApiValidationError(field, message)


class ApiError(Exception):
    """404 and 409 replies: {"message": ..., **extra}."""

    def __init__(self, status: int, message: str, **extra):
        self.status = status
        self.message = message
        self.extra = extra


async def api_error_handler(_request: Request, exc: ApiError) -> JSONResponse:
    return JSONResponse(status_code=exc.status, content={"message": exc.message, **exc.extra})


def _record_for(request: Request) -> str | None:
    parts = [p for p in request.url.path.split("/") if p]
    if len(parts) >= 2 and parts[0] == "api":
        return RECORD_BY_PATH.get(parts[1])
    return None


def _field_for(loc: tuple) -> str:
    if len(loc) > 1 and loc[0] == "body" and isinstance(loc[1], str):
        return loc[1]
    strings = [p for p in loc if isinstance(p, str)]
    return strings[-1] if strings else "body"


async def validation_error_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    record = _record_for(request)
    messages = MESSAGES.get(record or "", {})
    errors: dict[str, str] = {}
    for err in exc.errors():
        field = _field_for(tuple(err.get("loc", ())))
        if field in errors:
            continue
        ctx_error = (err.get("ctx") or {}).get("error")
        if err.get("type") == "value_error" and ctx_error is not None:
            errors[field] = str(ctx_error)
        elif field in messages:
            first, second = messages[field]
            errors[field] = second if err.get("type") in RANGE_ERRORS else first
        else:
            errors[field] = err.get("msg", "Check this field")
    return JSONResponse(status_code=422, content={"errors": errors})


async def api_validation_error_handler(_request: Request, exc: ApiValidationError) -> JSONResponse:
    return JSONResponse(status_code=422, content={"errors": {exc.field: exc.message}})


# ---------------------------------------------------------------------------
# Field types
# ---------------------------------------------------------------------------


def _trim(value):
    if isinstance(value, str):
        value = value.strip()
        return value or None
    return value


def _text(max_length: int):
    return Annotated[str, BeforeValidator(_trim), Field(max_length=max_length)]


def _optional_text(max_length: int):
    return Annotated[Optional[Annotated[str, Field(max_length=max_length)]], BeforeValidator(_trim)]


_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def _check_email(value: str | None) -> str | None:
    if value is not None and not _EMAIL_RE.match(value):
        raise ValueError(EMAIL_MESSAGE)
    return value


def _check_date(value: str | None) -> str | None:
    if value is None:
        return None
    try:
        if not _DATE_RE.match(value):
            raise ValueError
        date.fromisoformat(value)
    except ValueError:
        raise ValueError(DATE_MESSAGE) from None
    return value


def _check_datetime(value: str | None) -> str | None:
    if value is None:
        return None
    try:
        parsed = datetime.fromisoformat(value)
    except ValueError:
        raise ValueError("Enter when it happened") from None
    if parsed.tzinfo is not None or "T" not in value:
        raise ValueError("Enter when it happened")
    return parsed.replace(microsecond=0).isoformat(timespec="seconds")


Name200 = _text(200)
OptText100 = _optional_text(100)
OptText200 = _optional_text(200)
OptText50 = _optional_text(50)
OptText5000 = _optional_text(5000)
Email = Annotated[OptText200, AfterValidator(_check_email)]
DateText = Annotated[Optional[str], BeforeValidator(_trim), AfterValidator(_check_date)]
DateTimeText = Annotated[str, BeforeValidator(_trim), AfterValidator(_check_datetime)]
Description = _text(5000)
Id = Optional[StrictInt]
Cents = Annotated[StrictInt, Field(ge=0, le=MAX_VALUE_CENTS)]
Probability = Annotated[StrictInt, Field(ge=0, le=100)]
Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
ActivityType = Literal["note", "call", "email"]


class Body(BaseModel):
    model_config = ConfigDict(extra="ignore")

    def patch(self) -> dict:
        """Only the fields the client sent."""
        return {k: getattr(self, k) for k in self.model_fields_set}


# Create models. Update models type required fields without Optional and default them to
# None: a default isn't validated, so a missing field is fine, but an explicit null fails.


class OrganizationCreate(Body):
    name: Name200
    website: OptText200 = None
    industry: OptText100 = None
    notes: OptText5000 = None


class OrganizationUpdate(Body):
    name: Name200 = None  # type: ignore[assignment]
    website: OptText200 = None
    industry: OptText100 = None
    notes: OptText5000 = None


class ContactCreate(Body):
    name: Name200
    email: Email = None
    phone: OptText50 = None
    job_title: OptText200 = None
    organization_id: Id = None
    status: Status = "lead"


class ContactUpdate(Body):
    name: Name200 = None  # type: ignore[assignment]
    email: Email = None
    phone: OptText50 = None
    job_title: OptText200 = None
    organization_id: Id = None
    status: Status = None  # type: ignore[assignment]


class DealCreate(Body):
    name: Name200
    organization_id: StrictInt
    main_contact_id: Id = None
    stage: Stage = "new"
    value_cents: Cents
    probability: Optional[Probability] = None
    close_date: DateText = None


class DealUpdate(Body):
    name: Name200 = None  # type: ignore[assignment]
    organization_id: StrictInt = None  # type: ignore[assignment]
    main_contact_id: Id = None
    stage: Stage = None  # type: ignore[assignment]
    value_cents: Cents = None  # type: ignore[assignment]
    probability: Probability = None  # type: ignore[assignment]
    close_date: DateText = None


class DealMove(Body):
    stage: Stage
    index: Annotated[StrictInt, Field(ge=0)]


class ActivityCreate(Body):
    type: ActivityType
    contact_id: Id = None
    deal_id: Id = None
    description: Description
    occurred_at: DateTimeText
    follow_up_date: DateText = None
    done: StrictBool = False


class ActivityUpdate(Body):
    type: ActivityType = None  # type: ignore[assignment]
    contact_id: Id = None
    deal_id: Id = None
    description: Description = None  # type: ignore[assignment]
    occurred_at: DateTimeText = None  # type: ignore[assignment]
    follow_up_date: DateText = None
    done: StrictBool = None  # type: ignore[assignment]
