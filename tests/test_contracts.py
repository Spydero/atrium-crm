"""Exercise the running local API and the migrated test database."""
import http.cookiejar
import json
import os
import subprocess
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path

import pytest

BASE = os.getenv("API_URL")
ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture
def client():
    if not BASE:
        pytest.skip("Set API_URL for live API checks")
    assert urllib.parse.urlsplit(BASE).hostname in ("localhost", "127.0.0.1")
    browser = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

    def call(path, data=None, method=None):
        req = urllib.request.Request(BASE + path, json.dumps(data).encode() if data is not None else None,
                                     {"Origin": "http://localhost:3000", "Content-Type": "application/json"}, method=method)
        try:
            return browser.open(req, timeout=10)
        except urllib.error.HTTPError as error:
            return error
    return call


def test_health_and_trace(client):
    first, second = client("/health"), client("/health")
    assert json.load(first) == {"ok": True, "service": "atrium-api"}
    assert uuid.UUID(first.headers["X-Request-Id"]) != uuid.UUID(second.headers["X-Request-Id"])


@pytest.mark.parametrize("path", [
    "/leads", "/listings", "/messages", "/guides", "/calendar", "/dashboard",
    "/money", "/settings", "/reports", "/shortlists", "/platform/me", "/platform/overview/users", "/platform/overview/requests", "/testing/places",
])
def test_anonymous_access_denied(client, path):
    assert client("/api" + path).status == 401


@pytest.mark.parametrize("name", ["missing.svg", "missing.html", "missing.png", "a%2Fb.jpg"])
def test_invalid_upload_is_never_served(client, name):
    assert client("/uploads/" + name).status == 404


def test_brokerage_owner_cannot_enter_ops(client):
    login = client("/api/auth/sign-in/email", {"email": "owner@atrium.demo", "password": "demo1234"})
    assert login.status == 200
    assert client("/api/leads").status == 200
    assert client("/api/platform/me").status == 403
    for group in ("users", "requests"):
        assert client("/api/platform/overview/" + group).status == 403
    assert client("/api/leads/merge", {"primaryId": "", "duplicateIds": []}).status == 400


def test_migration_history_matches_checkout():
    url = os.getenv("DATABASE_URL")
    if not url:
        pytest.skip("Set DATABASE_URL for migration checks")
    parsed = urllib.parse.urlsplit(url)
    assert parsed.hostname in ("localhost", "127.0.0.1")
    query = 'SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL'
    applied = subprocess.check_output(["psql", "-XAt", url, "-c", query], text=True)
    expected = {p.parent.name for p in (ROOT / "apps/api/prisma/migrations").glob("*/migration.sql")}
    assert set(applied.splitlines()) == expected


def test_ops_suspension_and_audit_are_consistent(client):
    url = os.getenv("DATABASE_URL")
    if not url:
        pytest.skip("Set DATABASE_URL for the isolated Ops fixture")
    assert urllib.parse.urlsplit(url).hostname in ("localhost", "127.0.0.1")
    key = uuid.uuid4().hex

    def sql(statement):
        return subprocess.check_output(["psql", "-XqAt", "-v", "ON_ERROR_STOP=1", url, "-c", statement],
                                       text=True).strip()

    login = client("/api/auth/sign-in/email", {"email": "platform@atrium.demo", "password": "demo1234"})
    assert login.status == 200
    assert client("/api/platform/overview/users?offset=-1").status == 400
    assert client("/api/platform/overview/unknown").status == 404
    for group in ("users", "requests"):
        result = json.load(client("/api/platform/overview/" + group))
        assert len(result["rows"]) <= 50 and isinstance(result["more"], bool)
    actor = json.load(client("/api/platform/me"))["user"]["id"]
    sql(f"""INSERT INTO "Organization" (id,name,slug,"updatedAt")
            VALUES ('{key}','Audit fixture','{key}',now())""")
    try:
        route = "/api/platform/organizations/" + key
        assert client(route, {"status": "INVALID"}, "PATCH").status == 400
        assert client(route, {"status": "SUSPENDED"}, "PATCH").status == 200
        assert sql(f"""SELECT status FROM "Organization" WHERE id='{key}'""") == "SUSPENDED"
        assert sql(f"""SELECT "actorId",action,details->>'status' FROM "Audit"
                       WHERE "organizationId"='{key}' AND "targetId"='{key}'""") == (
            f"{actor}|organization.update|SUSPENDED"
        )
    finally:
        sql(f"""DELETE FROM "Audit" WHERE "organizationId"='{key}';
                DELETE FROM "Organization" WHERE id='{key}'""")
