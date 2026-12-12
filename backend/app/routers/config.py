"""GET /config (section 2.7): the three public settings the browser needs. No sign-in."""

from fastapi import APIRouter, Request

TEST_AUTH_PATH = "/api/test-auth"

router = APIRouter(tags=["config"])


@router.get("/config")
def get_config(request: Request) -> dict[str, str]:
    settings = request.app.state.settings
    supabase_url = settings.supabase_url
    if settings.test_auth:
        # A path on the page's own address. Behind Vite's proxy the backend sees its own host, not
        # the page's, so a full URL built from the request would be cross-origin and fail CORS.
        supabase_url = TEST_AUTH_PATH
    return {
        "supabase_url": supabase_url,
        "supabase_publishable_key": settings.supabase_publishable_key,
        "team_timezone": settings.team_timezone,
    }
