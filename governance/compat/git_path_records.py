"""Read Core checkers' Git path lists without quoting or whitespace loss."""

from __future__ import annotations

import re
import subprocess
from pathlib import Path


def _git_fields(root: Path, args: list[str]) -> list[bytes]:
    command = [args[0], "-z", *args[1:]]
    description = "git " + " ".join(command)
    try:
        result = subprocess.run(["git", *command], cwd=root, capture_output=True)
    except OSError as exc:
        raise RuntimeError(f"{description} failed: {exc}") from exc
    if result.returncode:
        detail = result.stderr.decode("utf-8", errors="backslashreplace").strip()
        raise RuntimeError(f"{description} failed (exit {result.returncode}): {detail}")
    if not result.stdout:
        return []
    fields = result.stdout.split(b"\0")
    if fields.pop() or b"" in fields:
        raise RuntimeError(f"{description} returned malformed path records")
    return fields


def git_paths(root: Path, args: list[str]) -> list[str]:
    """Read paths from ls-files or diff --name-only."""
    return [field.decode("utf-8", errors="surrogateescape") for field in _git_fields(root, args)]


def git_name_status(
    root: Path, args: list[str], *, rename_sources: dict[str, str] | None = None
) -> list[tuple[str, str]]:
    """Read diff --name-status as (status, path), using the destination for R/C."""
    fields = iter(_git_fields(root, args))
    changes: list[tuple[str, str]] = []
    try:
        for field in fields:
            if not re.fullmatch(rb"[ADMTU]|[MRC](?:0[0-9]{2}|100)", field):
                raise RuntimeError(f"Unknown Git diff status {field!r}")
            status = field.decode("ascii")
            path = next(fields).decode("utf-8", "surrogateescape")
            if status.startswith(("R", "C")):
                destination = next(fields).decode("utf-8", "surrogateescape")
                if status.startswith("R") and rename_sources is not None:
                    rename_sources[destination] = path
                path = destination
            changes.append((status, path))
    except (StopIteration, UnicodeDecodeError) as exc:
        raise RuntimeError("git diff --name-status returned malformed path records") from exc
    return changes


def git_status(root: Path) -> list[tuple[str, str]]:
    """Read porcelain-v1 status as (status, path), using the destination for R/C."""
    fields = iter(_git_fields(root, ["status", "--porcelain=v1", "--untracked-files=all"]))
    changes: list[tuple[str, str]] = []
    try:
        for field in fields:
            if not re.match(rb"(?:[ MADRCUT][ MADRCUT]|\?\?|!!) .", field, re.DOTALL) or field.startswith(b"  "):
                raise RuntimeError("git status --porcelain returned malformed path records")
            status = field[:2].decode("ascii").strip()
            path = field[3:].decode("utf-8", errors="surrogateescape")
            if "R" in status or "C" in status:
                next(fields)  # Porcelain -z lists the destination before the source.
            changes.append((status, path))
    except (StopIteration, UnicodeDecodeError) as exc:
        raise RuntimeError("git status --porcelain returned malformed path records") from exc
    return changes
