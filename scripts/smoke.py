"""Checks a running MoveRush API from the outside, then removes the account it created.

Uses only the standard library. ``--full`` waits out the 120 second clock and submits a real run.
"""

import json
import secrets
import sys
import time
import urllib.error
import urllib.request

ARGS = [arg for arg in sys.argv[1:] if not arg.startswith("--")]
BASE = ARGS[0].rstrip("/") if ARGS else "http://127.0.0.1:8000"


def call(method, path, body=None, token=None):
    request = urllib.request.Request(BASE + path, method=method)
    request.add_header("Content-Type", "application/json")
    if token:
        request.add_header("Authorization", f"Bearer {token}")
    data = json.dumps(body).encode() if body is not None else None
    try:
        with urllib.request.urlopen(request, data, timeout=15) as response:
            return response.status, json.loads(response.read() or b"null")
    except urllib.error.HTTPError as error:
        return error.code, json.loads(error.read() or b"null")


def expect(label, actual, wanted):
    if actual != wanted:
        sys.exit(f"FAIL {label}: expected {wanted}, got {actual}")
    print(f"ok   {label}")


def main():
    expect("ready", call("GET", "/health/ready")[0], 200)
    expect("private data needs a token", call("GET", "/api/v1/me")[0], 401)

    name = "smoke" + secrets.token_hex(4)
    password = secrets.token_urlsafe(18)
    status, account = call(
        "POST",
        "/api/v1/auth/register",
        {"username": name, "password": password, "display_name": name},
    )
    expect("sign up", status, 201)
    token = account["access_token"]
    try:
        play(token)
    finally:
        status, _ = call("DELETE", "/api/v1/me/data", {"password": password}, token)
        expect("account removed", status, 204)
    print("PASS")


def play(token):
    status, run = call(
        "POST",
        "/api/v1/runs/start",
        {"division": "keyboard", "ruleset_version": 2, "client_build": "smoke"},
        token,
    )
    expect("run started", status, 201)
    path = f"/api/v1/runs/{run['run_id']}/finish"
    body = {
        "ticket": run["ticket"],
        "ruleset_version": 2,
        "events": [{"seq": 1, "tick": 0, "kind": "pace_start"}],
    }
    status, error = call("POST", path, body, token)
    expect("early finish refused", (status, error["error"]["code"]), (409, "run_too_early"))

    if "--full" in sys.argv:
        print("...  waiting until the runner has hit something")
        for _ in range(25):
            time.sleep(5)
            status, result = call("POST", path, body, token)
            if status != 409:
                break
        expect("run verified", (status, result["status"]), (200, "accepted"))
        print(f"     server counted {result['coins']} coins, rank {result['rank']}")
        expect("same answer when repeated", call("POST", path, body, token)[1], result)

    status, _ = call("GET", "/api/v1/leaderboards?division=keyboard")
    expect("leaderboard readable", status, 200)


main()
