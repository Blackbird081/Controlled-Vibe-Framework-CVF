# Verify the public skill catalog

Memory class: FULL_RECORD

Status: ACTIVE_REFERENCE

docType: reference

Date: 2026-12-15

## Purpose

Verify what this checkout actually supplies. The [catalog snapshot](public-catalog-evidence.json)
records a search query, a loader receipt ID, a public metadata digest and
the unresolved evidence IDs for each of 25 active packages. It contains
no historical review text.

## Scope and verification

From the repository root, run the following offline checks with Python 3.

```sh
python -B governance/compat/replay_public_skill_catalog.py
python -B -m unittest governance.compat.test_replay_public_skill_catalog
```

The replay reads package text as data. It uses the existing loader and
checks the returned identity, path, body and receipt. For each fixed query
it compares the top runtime-eligible recommendation to the expected ID.
The Jev roster must match registry titles, triggers, purposes and package
source metadata. The replay makes no network request and executes no skill instructions.

Exit code zero confirms the pinned queries, first results, loader receipts
(including body hashes), active registry entries, package source metadata,
truth packets and unresolved reference mapping. Selection profiles and the
generated inventory are checked for consistency. Web checks cover projected
IDs, flags, local evidence counts and totals. They do not pin all Web text.
Only the existence of each adapter contract is checked. Other package files
and inactive entries are outside the snapshot.

Run these checks manually in a public checkout. GitHub workflows do not run
the replay or its unit tests. The second
output line reports historical verification separately. A new error,
a changed reference, or an unexpected improvement requires review before
replacing the snapshot. Do not regenerate expectations to suppress failure.

## What the eight source groups can support

The IDs below identify unavailable sources in the original packets.
The last column describes narrower observations that are reproducible today.
Each package lists its applicable IDs in the snapshot.

| Original evidence ID | References | Public observation |
|---|---:|---|
| EV-R3-WORKER | 24 | The loader returns the expected text and a matching read receipt. |
| EV-R5-AUDIT | 24 | The loader reports eligibility for the named package in this checkout. |
| EV-R7-PROMOTION | 6 | Source metadata and the registry agree on current active status. |
| EV-SCPL-T2 | 18 | The fixed query returns the intended package first. |
| EV-ASCP-P1-P3-COMPLETION | 6 | The adapter contract is present and the package is projected on the Web. |
| EV-ASCP-P4-P6-COMPLETION | 18 | Inventory and Web metadata agree on package coverage and local evidence counts. |
| EV-UAT | 1 | The reviewer package is discoverable by its fixed query. |
| EV-COMPLETION | 1 | Its package body, receipt and Jev metadata match the recorded inputs. |

## Reproduction details

The loader hashes UTF-8 text after universal newline handling. The receipt
ID hashes the receipt without its ID using sorted compact JSON. The public
metadata digest uses the same JSON encoding on the ordered array of registry
entry, package source and truth packet. These are content comparisons.
They neither authenticate a publisher nor assert byte equality to Git blobs.

The regression suite uses temporary copies. It changes a package body,
replaces a single historical reference without changing the total, and
changes a Jev title without changing IDs. Each change must fail replay.

## Claim boundary

The original check remains available separately.

```sh
python -B governance/compat/check_skill_truth_packets.py --enforce
```

It fails on this public snapshot because 98 references to eight review
documents cannot be verified here. The replay cannot establish historical
approval, user acceptance, adapter execution or production behavior.
The original packets, decisions and enforcement rules remain unchanged.
A reader who needs those claims should treat them as unverified.
