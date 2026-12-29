import os
import re
from datetime import datetime, timedelta
from urllib.parse import urlparse
import requests
from sqlalchemy.orm import Session
from database.models import GitHubCache

GITHUB_API = "https://api.github.com"


def parse_github_username(raw_input: str) -> str:
    text = raw_input.strip()
    if not text:
        raise ValueError("Please enter a GitHub username or profile URL.")
    if "github.com" in text or text.startswith("http"):
        parsed = urlparse(text if text.startswith("http") else f"https://{text}")
        if parsed.netloc.lower() not in {"github.com", "www.github.com"}:
            raise ValueError("Only github.com profile URLs are permitted.")
        parts = [p for p in parsed.path.split("/") if p]
        if not parts:
            raise ValueError("Could not find username in GitHub URL.")
        text = parts[0]
    if not re.match(r"^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$", text):
        raise ValueError("Invalid GitHub username format.")
    return text.lower()


def fetch_github_profile(db: Session, raw_input: str) -> dict:
    username = parse_github_username(raw_input)
    cached = db.query(GitHubCache).filter(GitHubCache.username == username).first()
    if cached and datetime.utcnow() - cached.fetched_at < timedelta(hours=1):
        return {**cached.payload, "cached": True}

    headers = {"Accept": "application/vnd.github+json", "User-Agent": "CareerLens"}
    token = os.getenv("GITHUB_TOKEN", "").strip()
    if token:
        headers["Authorization"] = f"Bearer {token}"

    user_res = requests.get(f"{GITHUB_API}/users/{username}", headers=headers, timeout=10)
    if user_res.status_code == 404:
        raise ValueError("GitHub user not found.")
    if user_res.status_code in {403, 429}:
        raise ValueError("GitHub API rate limit exceeded. Add GITHUB_TOKEN in .env or retry later.")
    user_res.raise_for_status()
    user_data = user_res.json()

    repos_res = requests.get(
        f"{GITHUB_API}/users/{username}/repos?per_page=30&sort=updated",
        headers=headers,
        timeout=10,
    )
    repos_res.raise_for_status()
    repos = [r for r in repos_res.json() if not r.get("fork")] or repos_res.json()
    if not repos:
        raise ValueError(f"User @{username} has no public repositories.")

    languages = {}
    topics = []
    stars = 0
    last_commit = None
    for repo in repos:
        stars += repo.get("stargazers_count", 0)
        pushed = repo.get("pushed_at")
        if pushed and (last_commit is None or pushed > last_commit):
            last_commit = pushed
        lang = repo.get("language")
        if lang:
            languages[lang] = languages.get(lang, 0) + 1
        topics.extend(repo.get("topics") or [])

    payload = {
        "username": user_data["login"],
        "public_repos": user_data.get("public_repos", len(repos)),
        "stars": stars,
        "last_commit": last_commit,
        "languages": languages,
        "topics": list(set(topics)),
        "cached": False,
    }

    if cached:
        cached.payload = payload
        cached.fetched_at = datetime.utcnow()
    else:
        db.add(GitHubCache(username=username, payload=payload, fetched_at=datetime.utcnow()))
    db.commit()
    return payload
