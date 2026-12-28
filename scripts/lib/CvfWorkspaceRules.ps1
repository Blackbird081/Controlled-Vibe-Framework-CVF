function Get-CvfBeforeActingSection([string]$CorePath) {
    $source = Join-Path $CorePath "docs/reference/CVF_WORKSPACE_RULES.md"
    $text = [IO.File]::ReadAllText($source)
    $sections = [regex]::Matches($text, '(?ms)^## Before acting\r?\n.*?(?=^## |\z)')
    if ($sections.Count -ne 1) {
        throw "Expected one 'Before acting' section in $source"
    }
    return $sections[0].Value.TrimEnd()
}

function Merge-CvfBeforeActingSection([string]$Content, [string]$Section) {
    $start = '<!-- CVF Before acting: start -->'
    $end = '<!-- CVF Before acting: end -->'
    $newline = if ($Content.Contains("`r`n") -or ($Content.Length -eq 0 -and $Section.Contains("`r`n"))) {
        "`r`n"
    } else { "`n" }
    $sectionText = [regex]::Replace($Section, '\r?\n', $newline)
    $block = $start + $newline + $sectionText + $newline + $end
    $region = [regex]::new('(?ms)^' + [regex]::Escape($start) + '\r?\n.*?^' + [regex]::Escape($end) + '(?=\r?$)')
    $regions = $region.Matches($Content)
    $starts = [regex]::Matches($Content, [regex]::Escape($start)).Count
    $ends = [regex]::Matches($Content, [regex]::Escape($end)).Count
    $remaining = $region.Replace($Content, '')
    if ($regions.Count -gt 1 -or $starts -ne $regions.Count -or $ends -ne $regions.Count -or
        $remaining -match '(?m)^ {0,3}#{1,6}[ \t]*Before[ \t]+acting\b') {
        throw "WORKSPACE_RULES.md has an ambiguous 'Before acting' section. Preserve the local file and reconcile that section before refreshing."
    }
    if ($regions.Count -eq 1) {
        $match = $regions[0]
        return $Content.Remove($match.Index, $match.Length).Insert($match.Index, $block)
    }
    $title = [regex]::Match($Content, '(?m)^# [^\r\n]+')
    if ($title.Success) {
        return $Content.Insert($title.Index + $title.Length, $newline + $newline + $block + $newline)
    }
    return $block + $newline + $newline + $Content
}

# Second managed region: the warning about the Core folder that all projects share.
function Merge-CvfSharedCoreSection([string]$Content) {
    $start = '<!-- CVF shared Core: start -->'
    $end = '<!-- CVF shared Core: end -->'
    $region = [regex]::new('(?ms)^' + [regex]::Escape($start) + '\r?\n.*?^' + [regex]::Escape($end) + '(?=\r?$)')
    $regions = $region.Matches($Content)
    # An existing region keeps its own line ending, so an unchanged one is not rewritten.
    $sample = if ($regions.Count -eq 1) { $regions[0].Value } else { $Content }
    $newline = [regex]::Match($sample, '\r?\n').Value
    if (-not $newline) { $newline = "`n" }
    $warning = @'
**Shared Core updates: ask the owner first.** The update commands move
`.Controlled-Vibe-Framework-CVF/`, the Core folder shared by every project in this
workspace. Any project pinned to the previous commit then stops at its activation
gate (`ACT_CORE_INTEGRITY`).

- Report `BEHIND_PUBLIC_REMOTE` to the owner and continue authorized work on the
  clean project pin when required checks pass. A new project baseline alone
  needs no Core update. Diverged or unrelated history or a pin mismatch blocks
  dependent work.
- Recommend an upgrade only for a specific missing fix or capability or at the
  owner's request. Never move the shared Core or repin projects automatically.
- Never run update commands for one project's benefit, on a restart, or because a check
  reports that the Core is behind the remote.
- First tell the owner which projects pin the current Core commit, and wait for
  the owner's yes.
- The update stops by itself, before any write, when a dependent project is not
  named. `-ProjectListPath` (with `-UpdateProjectManifests`) lists the projects to
  repin, `-StayingProjectListPath` the projects that stay on the old pin and stop
  until repinned, and `-ExpectedCoreCommit` the approved target commit.
- These lists record the owner's decision. They do not grant it.
'@
    $block = $start + $newline + [regex]::Replace($warning, '\r?\n', $newline) + $newline + $end
    $starts = [regex]::Matches($Content, [regex]::Escape($start)).Count
    $ends = [regex]::Matches($Content, [regex]::Escape($end)).Count
    if ($regions.Count -gt 1 -or $starts -ne $regions.Count -or $ends -ne $regions.Count) {
        throw "WORKSPACE_RULES.md has an ambiguous 'shared Core' region. Preserve the local file and reconcile that region before refreshing."
    }
    if ($regions.Count -eq 1) {
        return $Content.Remove($regions[0].Index, $regions[0].Length).Insert($regions[0].Index, $block)
    }
    $command = [regex]::Matches($Content, '(?m)^Reconcile the hidden core with the latest public remote:(?=\r?$)')
    if ($command.Count -eq 1) { return $Content.Insert($command[0].Index, $block + $newline + $newline) }
    $before = [regex]::Match($Content, '(?m)^<!-- CVF Before acting: end -->(?=\r?$)')
    if ($before.Success) { return $Content.Insert($before.Index + $before.Length, $newline + $newline + $block) }
    return $Content + $newline + $newline + $block + $newline
}

# Rewrites the managed regions of an existing rules file; every other byte is kept.
# Without a Before acting section only the shared Core region is touched.
function Update-CvfRulesFile([string]$RulesPath, [string]$BeforeActing = "", [switch]$ValidateOnly) {
    if ([IO.File]::GetAttributes($RulesPath) -band [IO.FileAttributes]::ReparsePoint) {
        throw "Refusing to refresh a linked workspace rules file: $RulesPath"
    }
    $reader = [IO.StreamReader]::new($RulesPath, [Text.UTF8Encoding]::new($false, $true), $true)
    try {
        $current = $reader.ReadToEnd()
        $encoding = $reader.CurrentEncoding
    }
    finally {
        $reader.Dispose()
    }
    # A byte order mark makes the reader drop strict decoding and replace bad bytes.
    [byte[]]$again = $encoding.GetPreamble() + $encoding.GetBytes($current)
    if (-not [Linq.Enumerable]::SequenceEqual([byte[]][IO.File]::ReadAllBytes($RulesPath), $again)) {
        throw "Refusing to refresh a workspace rules file whose bytes are not valid text in its encoding: $RulesPath"
    }
    $updated = if ($BeforeActing) { Merge-CvfBeforeActingSection -Content $current -Section $BeforeActing } else { $current }
    $updated = Merge-CvfSharedCoreSection -Content $updated
    if ($ValidateOnly -or $updated -ceq $current) { return }
    $temporaryRules = Join-Path (Split-Path -Parent $RulesPath) ("WORKSPACE_RULES." + [guid]::NewGuid().ToString("N") + ".tmp")
    try {
        $stream = [IO.File]::Open($temporaryRules, 'CreateNew', 'Write', 'None')
        $writer = [IO.StreamWriter]::new($stream, $encoding)
        try { $writer.Write($updated) } finally { $writer.Dispose() }
        [IO.File]::Replace($temporaryRules, $RulesPath, [NullString]::Value)
    }
    finally {
        if ([IO.File]::Exists($temporaryRules)) { [IO.File]::Delete($temporaryRules) }
    }
    Write-Ok "Refreshed managed sections in $RulesPath"
}

# True when a rules file differs from its preserved copy only by the shared Core region.
# The region's text is not compared: the installer of a newer Core writes its own.
function Test-CvfSharedCoreMergeOnly($Originals, [string]$RulesPath) {
    $original = @($Originals | Where-Object { $_.Path -eq $RulesPath -and $_.Copy })
    if ($original.Count -ne 1) { return $false }
    try {
        $before = [IO.File]::ReadAllText($original[0].Copy)
        $after = [IO.File]::ReadAllText($RulesPath)
    }
    catch { return $false }
    $pattern = '(?ms)^<!-- CVF shared Core: start -->\r?\n.*?^<!-- CVF shared Core: end -->(?=\r?$)'
    $was = [regex]::Matches($before, $pattern)
    $now = [regex]::Matches($after, $pattern)
    if ($now.Count -ne 1 -or $was.Count -gt 1) { return $false }
    if ($was.Count -eq 1) { return $after.Remove($now[0].Index, $now[0].Length) -ceq $before.Remove($was[0].Index, $was[0].Length) }
    # A new region arrives with the line breaks Merge-CvfSharedCoreSection puts around it.
    $gap = [regex]::Match($now[0].Value, '\r?\n').Value * 2
    $single = [regex]::Match($now[0].Value, '\r?\n').Value
    foreach ($added in @(@("", $gap), @($gap, ""), @($gap, $single))) {
        $from = $now[0].Index - $added[0].Length
        $to = $now[0].Index + $now[0].Length + $added[1].Length
        if ($from -lt 0 -or $to -gt $after.Length) { continue }
        if ($after.Substring($from, $added[0].Length) -cne $added[0]) { continue }
        if ($after.Substring($to - $added[1].Length, $added[1].Length) -cne $added[1]) { continue }
        if ($after.Remove($from, $to - $from) -ceq $before) { return $true }
    }
    return $false
}

function Initialize-CvfWorkspaceRules([string]$RulesPath, [string]$CorePath) {
    if (-not (Test-Path -LiteralPath $RulesPath -PathType Leaf)) {
        $workspaceRulesContent = @'
# CVF Workspace Rules

This folder is a CVF workspace container. It is not a git repository.

## Required layout

````text
CVF-Workspace/
  .Controlled-Vibe-Framework-CVF/
  <Application-Project-1>/
  <Application-Project-2>/
  WORKSPACE_RULES.md
````

## Rules

- `.Controlled-Vibe-Framework-CVF/` is the CVF governance repository.
- Application projects must be sibling folders, not children of the CVF governance repository.
- Do not add downstream application code inside `.Controlled-Vibe-Framework-CVF/`.
- Run CVF core update commands from `.Controlled-Vibe-Framework-CVF/`.
- Move the hidden core only on the owner's decision, with `scripts/update_cvf_workspace_public_core.ps1`.
- Run application work from the application project root.
- Before project work, read the workspace-root `AGENTS.md` and `CVF_WORKSPACE_MEMORY.md` when present. `AGENTS.md` is the workspace-local entrypoint and index; `CVF_WORKSPACE_MEMORY.md` is the workspace-local memory front door. Both survive Core and rule-pack updates. Check them before asking the owner a business question. Their absence blocks nothing. They grant no authority; project policy and the project `AGENTS.md` still control.
- Keep provider keys and secrets out of this file, `.cvf/`, generated `AGENTS.md`, and bootstrap logs.

## Development Responsibility And Feedback

Apply `docs/reference/CVF_PRODUCT_MILESTONE_COVERAGE_CONTRACT_2026-10-23.md`,
section "Development-Owned Internal Readiness Before User Feedback", in the CVF core.
The development team proves usable product delivery before requesting feedback;
noncoders supply business decisions, not technical QA. Follow its acceptance layers,
five evidence questions and authority/claim limits in the existing project records.

## Reference

Canonical source: `.Controlled-Vibe-Framework-CVF/docs/reference/CVF_WORKSPACE_RULES.md`
'@
        $beforeActing = Get-CvfBeforeActingSection -CorePath $CorePath
        $workspaceRulesContent = Merge-CvfBeforeActingSection -Content $workspaceRulesContent -Section $beforeActing
        $workspaceRulesContent = Merge-CvfSharedCoreSection -Content $workspaceRulesContent
        Set-Content -LiteralPath $RulesPath -Value $workspaceRulesContent -Encoding utf8
        Write-Ok "Created: $RulesPath"
    }
    else {
        Write-Info "Workspace rules already exist: $RulesPath"
    }
}

function Write-LocalWorkspaceRules([string]$Workspace, [string]$CorePath, [string]$PublicRemote, [switch]$ValidateOnly) {
    $rulesPath = Join-Path $Workspace "WORKSPACE_RULES.md"
    $beforeActing = Get-CvfBeforeActingSection -CorePath $CorePath
    if (Test-Path -LiteralPath $rulesPath -PathType Leaf) {
        Update-CvfRulesFile -RulesPath $rulesPath -BeforeActing $beforeActing -ValidateOnly:$ValidateOnly
        return
    }
    if ($ValidateOnly) { return }
    $projects = Get-ChildItem -LiteralPath $Workspace -Directory -Force |
        Where-Object { $_.Name -notin (Get-CvfNonProjectFolderNames) } |
        Sort-Object Name |
        ForEach-Object { "  $($_.Name)/" }
    $projectList = if ($projects.Count -gt 0) { $projects -join "`r`n" } else { "  <Application-Project>/" }
    $content = @"
# CVF Workspace Rules

> Local generated workspace copy.
>
> Canonical source: `.Controlled-Vibe-Framework-CVF/docs/reference/CVF_WORKSPACE_RULES.md`.

## Purpose

This root is a non-git container for the public CVF core clone and sibling
downstream projects. Application work belongs in each project folder.

## Required Layout

~~~text
CVF-Workspace/
  .Controlled-Vibe-Framework-CVF/
  CVF_RULE_PACKS/
  <Application-Project>/
  WORKSPACE_RULES.md
  AGENTS.md
  CVF_WORKSPACE_RULE_PACKS.md
  CVF_WORKSPACE_MEMORY.md
  AGENT_HANDOFF.md
  New-CVF-Governed-Project.ps1
  Run-CVF-NewProject-Enforcement.ps1
  Update-CVF-Workspace.ps1
~~~

## Public Core

- Path: $CorePath
- Remote: $PublicRemote
- Keep downstream application source outside `.Controlled-Vibe-Framework-CVF/`.
- Run framework maintenance and workspace reconciliation from the public core.

Reconcile the hidden core with the latest public remote:

~~~powershell
powershell -ExecutionPolicy Bypass -File ".\Update-CVF-Workspace.ps1" -RunGate -ExpectedCoreCommit "<approved-commit>" ``
  -UpdateProjectManifests -ProjectListPath ".\projects-to-repin.json" ``
  -StayingProjectListPath ".\projects-staying.json"
~~~

If the root update wrapper is missing, run the hidden-core reconciler directly:

~~~powershell
powershell -ExecutionPolicy Bypass -File ".Controlled-Vibe-Framework-CVF\scripts\update_cvf_workspace_public_core.ps1" ``
  -WorkspaceRoot "$Workspace" -ExpectedCoreCommit "<approved-commit>" ``
  -UpdateProjectManifests -ProjectListPath ".\projects-to-repin.json" ``
  -StayingProjectListPath ".\projects-staying.json"
~~~

Each list is a UTF-8 JSON array of project folder names, such as
``["project-a", "project-b"]``. Leave out a list that would be empty
(``-UpdateProjectManifests`` goes together with ``-ProjectListPath``). A workspace
with no project pinned to the current Core commit needs neither list.

## Rule Packs And Agent Continuity

- `CVF_RULE_PACKS/ACTIVE_RULE_PACK.json` records the active rule pack when one is installed.
- `CVF_WORKSPACE_RULE_PACKS.md` explains the installed rule pack and refresh flow.
- Before project work, read the workspace-root AGENTS.md and CVF_WORKSPACE_MEMORY.md when present. AGENTS.md is the workspace-local entrypoint and index; CVF_WORKSPACE_MEMORY.md is the workspace-local memory front door. Both survive Core and rule-pack updates. Check them before asking the owner a business question. Their absence blocks nothing. They grant no authority; project policy and the project AGENTS.md still control.
- `AGENT_HANDOFF.md` is the workspace-local handoff file.
- Rule packs are selected local guidance; they do not turn this workspace into the private full CVF repository.
- Project-level `AGENTS.md`, manifests, policies, and handoffs still belong to each downstream project.

## Current Sibling Projects

~~~text
$projectList
~~~

## Project Development Application

Project activation: before dependent dispatch, compare the project-owned
``.cvf/workspace-activation.json`` with its pinned Core/profile and project policy.
For read-only comparison run ``python .Controlled-Vibe-Framework-CVF/scripts/lib/downstream_governance/cvf_workspace_activation.py --project <project> --core-only``.
For admission run the trusted Core runner with ``run --trusted --phase pre-dispatch
--project-root <project> --packet <work-order>``. Core-only policy never opens supplemental pack sources;
separate held dependencies need an owner. Local reviews evidence meaning.

On first authorized work in a new project, the agent proactively applies
docs/reference/downstream_gate_profile/CVF_PROJECT_DEVELOPMENT_APPLICATION_STANDARD.md.
Connect the inherited common baseline, project-specific controls and task evidence
in the existing design/roadmap before dependent BUILD. Read sources first; ask
only for unresolved business choices. Refresh at material scope/risk changes.
Resolve the standard through the active rule-pack artifact
project-development-application-standard, or the project-pinned Core when present.
Record supplemental pack source/version separately from the project Core pin.
The workspace AGENTS.md template makes this discoverable at the parent entrypoint;
existing custom instructions require deliberate merge, not overwrite. Neither
folder presence nor copying instructions proves host loading or live compliance.

## Development Responsibility And Feedback

Apply docs/reference/CVF_PRODUCT_MILESTONE_COVERAGE_CONTRACT_2026-10-23.md,
section "Development-Owned Internal Readiness Before User Feedback", in the CVF core.
The development team proves usable product delivery before requesting feedback;
noncoders supply business decisions, not technical QA. Follow its acceptance layers,
five evidence questions and authority/claim limits in the existing project records.

## Boundary

Workspace doctor PASS proves local enforcement artifacts and public-core
freshness checks. It does not replace live provider-backed governance proof.
"@
    $content = Merge-CvfBeforeActingSection -Content $content -Section $beforeActing
    $content = Merge-CvfSharedCoreSection -Content $content
    Set-Content -LiteralPath $rulesPath -Value $content -Encoding utf8
    Write-Ok "Refreshed workspace rules: $rulesPath"
}

function Get-CvfNonProjectFolderNames { ".Controlled-Vibe-Framework-CVF", ".agents", "scripts", "_cvf-core-backups" }

# Writing a file with several hard links changes every linked name, so it is refused,
# as is a file whose link count cannot be read.
function Get-CvfHardLinkProblem([string]$Path) {
    try {
        if (-not ('CvfFileLinks' -as [type])) {
            Add-Type -TypeDefinition @'
using System;
using System.IO;
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;

public static class CvfFileLinks {
    [StructLayout(LayoutKind.Sequential)]
    private struct Information {
        public uint Attributes;
        public System.Runtime.InteropServices.ComTypes.FILETIME Created, Accessed, Written;
        public uint Volume, SizeHigh, SizeLow, Links, IndexHigh, IndexLow;
    }

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool GetFileInformationByHandle(SafeFileHandle file, out Information information);

    public static uint Count(string path) {
        using (FileStream stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete)) {
            Information information;
            if (!GetFileInformationByHandle(stream.SafeFileHandle, out information))
                throw new IOException("GetFileInformationByHandle failed with error " + Marshal.GetLastWin32Error());
            return information.Links;
        }
    }
}
'@
        }
        $links = [CvfFileLinks]::Count($Path)
    }
    catch { return "Cannot determine the hard link count of the manifest ${Path}: $($_.Exception.Message)" }
    if ($links -ne 1) {
        return "Refusing a manifest with $links hard links, because writing it would change every linked name: $Path"
    }
}

# The current commit of the shared Core, or nothing when it cannot be read. --git-dir
# keeps git from answering for a repository around a damaged Core.
function Get-CvfCoreHead([string]$CorePath) {
    $gitDir = Join-Path $CorePath ".git"
    if (-not (Test-Path -LiteralPath $gitDir)) { return "" }
    try { $head = (git "--git-dir=$gitDir" rev-parse HEAD 2>$null | Out-String).Trim() }
    catch { return "" }
    if ($head -cmatch '\A[0-9a-f]{40,64}\z') { return $head }
    return ""
}

# A rooted path in one spelling, so that "D:/a/b" and "D:\a\b\" name the same folder.
function Get-CvfComparablePath([string]$Path) {
    if (-not [IO.Path]::IsPathRooted($Path)) { return $Path }
    return [IO.Path]::GetFullPath($Path).TrimEnd("\")
}

# A repinned manifest must still pass activation, which compares its repository with the
# Core's origin. The updater always installs the public https clone.
function Get-CvfPinProblem($Manifest, [string]$ManifestPath, [string]$PublicRemote) {
    $names = @($Manifest.PSObject.Properties.Name)
    if ($names -cnotcontains "cvfCoreCommit") { return "Manifest has no cvfCoreCommit field: $ManifestPath" }
    if ($names -ccontains "cvfCoreRepository" -and [string]$Manifest.cvfCoreRepository -cne $PublicRemote) {
        return "Manifest cvfCoreRepository is '$($Manifest.cvfCoreRepository)', but the updated Core's origin is $PublicRemote, so activation would fail with ACT_CORE_INTEGRITY after the repin. Have the owner correct the field, or name the project as staying: $ManifestPath"
    }
}

# ConvertFrom-Json validates the document but discards duplicate keys and layout.
# Walk the original UTF-8 text (including any BOM) to locate just the root value.
function Get-CvfPinSpan([byte[]]$Bytes) {
    $utf8 = [Text.UTF8Encoding]::new($false, $true)
    $text = $utf8.GetString($Bytes)
    if ($text -notmatch '\A\uFEFF?[ \t\r\n]*\{') { throw "Expected a JSON manifest object" }
    # Consume complete quoted strings before looking at delimiters. Never skip
    # comments, single-quoted keys or other non-JSON input accepted by some hosts.
    $token = [regex]'\G(?:"(?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"(?<key>[ \t\r\n]*:)?|[{}\[\],]|[ \t\r\n]+|true|false|null|-?[0-9]+(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?)'
    $pos = [int]($text[0] -eq [char]0xFEFF)
    $depth = 0
    $span = $null
    $wantValue = $false
    while ($pos -lt $text.Length) {
        $part = $token.Match($text, $pos)
        if (-not $part.Success) { throw "Unsupported JSON syntax in manifest" }
        $pos += $part.Length
        $value = $part.Value
        if ($value -match '\A[ \t\r\n]') { continue }
        if ($wantValue) {
            if ($value[0] -ne '"' -or $part.Groups['key'].Success) { throw "Expected a string cvfCoreCommit in manifest" }
            $span = @{ Start = $utf8.GetByteCount($text, 0, $part.Index + 1)
                       Length = $utf8.GetByteCount($value) - 2 }
            $wantValue = $false
        }
        if ($value -eq '{' -or $value -eq '[') { $depth++; continue }
        if ($value -eq '}' -or $value -eq ']') { $depth--; continue }
        if ($depth -ne 1 -or -not $part.Groups['key'].Success) { continue }
        $raw = $value.Substring(0, $part.Groups['key'].Index - $part.Index)
        $name = $raw.Substring(1, $raw.Length - 2)
        if ($name.Contains('\')) { $name = (ConvertFrom-Json -InputObject ('{"k":' + $raw + '}')).k }
        if ($name -ieq 'cvfCoreCommit') {
            if ($span -or $name -cne 'cvfCoreCommit') { throw "Ambiguous cvfCoreCommit in manifest" }
            $wantValue = $true
        }
    }
    if (-not $span) { throw "Manifest has no cvfCoreCommit field" }
    return $span
}

function Get-CvfRepinnedBytes($Pin, [string]$Commit) {
    $span = $Pin.Span
    $suffix = $span.Start + $span.Length
    $buffer = [IO.MemoryStream]::new()
    try {
        $buffer.Write($Pin.Bytes, 0, $span.Start)
        $buffer.Write([Text.Encoding]::ASCII.GetBytes($Commit), 0, $Commit.Length)
        $buffer.Write($Pin.Bytes, $suffix, $Pin.Bytes.Length - $suffix)
        return ,$buffer.ToArray()
    }
    finally { $buffer.Dispose() }
}

# True when a folder's entries can be read; only the first one is asked for.
function Test-CvfListable([string]$Path) {
    try { $null = [IO.Directory]::EnumerateFileSystemEntries($Path).GetEnumerator().MoveNext(); return $true }
    catch { return $false }
}

# What could not be looked at is unknown, never "no project there".
function New-CvfUnlistedState($Entry, [string]$Reason) {
    [PSCustomObject]@{ Name = $Entry.Relative; Kind = "unknown"; Reason = $Reason; RealFolder = $Entry.Path
        RealManifest = ""; Top = $Entry.Top; Unlisted = $true }
}

# A link the scan met is unknown unless it leads to a folder the scan looked at anyway,
# or into the Core or the backup folder.
function Get-CvfLinkStates($Links, $Looked, [string[]]$Excluded, [string]$RealWorkspace) {
    foreach ($link in $Links) {
        try {
            $target = (Get-RealPath $link.Path).TrimEnd("\")
            if ($Looked.Contains($target)) { continue }
            if (@($Excluded | Where-Object { "$target\".StartsWith([IO.Path]::Combine($RealWorkspace, $_) + "\", [StringComparison]::OrdinalIgnoreCase) }).Count) { continue }
        }
        catch { } # A target that cannot be worked out is not known to be covered.
        New-CvfUnlistedState $link "link, not entered"
    }
}

# Projects below the direct child folders, down to 3 folder levels under the workspace.
# Links are never entered. Only a direct child can be repinned, so these can only stay.
function Get-CvfNestedStates($Folders, [string[]]$Excluded, [string]$Head, [string]$CorePath, [string]$RealCorePath, [string]$RealWorkspace) {
    $skipped = @(".git", "node_modules")
    $links = [System.Collections.Generic.List[object]]::new()
    $looked = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
    $null = $looked.Add($RealWorkspace.TrimEnd("\"))
    $level = @(foreach ($folder in $Folders) {
        if (($Excluded + $skipped) -contains $folder.Name) { continue }
        $entry = [PSCustomObject]@{ Path = $folder.FullName; Top = $folder.Name; Relative = $folder.Name }
        if (Test-IsLink $folder) { $links.Add($entry); continue }
        $null = $looked.Add([IO.Path]::Combine($RealWorkspace, $folder.Name))
        $entry
    })
    $unlisted = [System.Collections.Generic.List[object]]::new()
    foreach ($depth in 2, 3) {
        $level = @(foreach ($parent in $level) {
            try { $children = @(Get-ChildItem -LiteralPath $parent.Path -Directory -Force -ErrorAction Stop) }
            catch { $unlisted.Add((New-CvfUnlistedState $parent "folder could not be listed")); continue }
            foreach ($child in $children) {
                if ($skipped -contains $child.Name) { continue }
                $entry = [PSCustomObject]@{ Path = $child.FullName; Top = $parent.Top; Relative = "$($parent.Relative)/$($child.Name)" }
                # A linked .cvf is judged with the folder that holds it, below and for direct children.
                if (Test-IsLink $child) { if ($child.Name -ne ".cvf") { $links.Add($entry) }; continue }
                $null = $looked.Add([IO.Path]::Combine($RealWorkspace, $entry.Relative.Replace("/", "\")))
                $entry
            }
        })
        foreach ($entry in $level) {
            $dotCvf = Join-Path $entry.Path ".cvf"
            # The last level is not listed for children, so it is checked here.
            if ($depth -eq 3) {
                if (-not (Test-CvfListable $entry.Path)) { $unlisted.Add((New-CvfUnlistedState $entry "folder could not be listed")) }
                elseif ([IO.Directory]::Exists($dotCvf) -and -not (Test-CvfListable $dotCvf)) {
                    $unlisted.Add((New-CvfUnlistedState $entry ".cvf folder could not be listed"))
                }
            }
            if (-not (Get-Item -LiteralPath $dotCvf -Force -ErrorAction SilentlyContinue)) { continue }
            # Nothing for another Core or another pin; every unknown state is reported.
            $state = Get-CvfProjectState -Folder ([PSCustomObject]@{ Name = $entry.Relative; FullName = $entry.Path }) -Head $Head `
                -CorePath $CorePath -RealCorePath $RealCorePath -RealWorkspace $RealWorkspace
            if (-not $state) { continue }
            Add-Member -InputObject $state -NotePropertyName Top -NotePropertyValue $entry.Top
            $state
        }
    }
    $unlisted
    Get-CvfLinkStates $links $looked $Excluded $RealWorkspace
}

# A missing Core beside an earlier one is a recovery that failed, not a first installation.
function Get-CvfStrandedCoreProblem([string]$Workspace, [string]$CorePath) {
    $backupRoot = [IO.Path]::Combine($Workspace, "_cvf-core-backups")
    if (-not (Test-Path -LiteralPath $backupRoot -PathType Container)) { return }
    $prefix = [IO.Path]::GetFileName($CorePath) + "-"
    try { $kept = @(Get-ChildItem -LiteralPath $backupRoot -Directory -Force -ErrorAction Stop |
            Where-Object { $_.Name.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase) } | Sort-Object Name) }
    catch { return "The Core folder is missing and the backup folder cannot be listed: $backupRoot" }
    if ($kept.Count -eq 0) { return }
    $dated = @($kept | Where-Object { -not $_.Name.StartsWith("${prefix}failed-", [StringComparison]::OrdinalIgnoreCase) })
    $names = @($kept | ForEach-Object { if ($dated -contains $_) { "'$($_.FullName)'" } else { "'$($_.FullName)' (a replacement that failed)" } })
    $step = if ($dated.Count) { "rename '$($dated[-1].FullName)' to '$CorePath' (the newest earlier Core), then run the update again." }
        else { "none of them is an earlier Core; after checking that, rename each to another name such as '$backupRoot\rejected-1', then run the update again." }
    return "The Core folder is missing although Core folders are kept: $($names -join ', '). Nothing was written. Recovery: $step"
}

# Would a Core move stop this folder? Nothing for no, else "dependent" (it pins the
# current commit) or "unknown" (its state cannot be determined, with the reason).
function Get-CvfProjectState($Folder, [string]$Head, [string]$CorePath, [string]$RealCorePath, [string]$RealWorkspace) {
    $state = [PSCustomObject]@{ Name = $Folder.Name; Kind = "unknown"; Reason = ""; RealFolder = $Folder.FullName; RealManifest = "" }
    try {
        $state.RealFolder = Get-RealPath $Folder.FullName
        foreach ($reserved in @([IO.Path]::GetFileName($CorePath), "_cvf-core-backups")) {
            $inside = [IO.Path]::Combine($RealWorkspace, $reserved) + "\"
            if ("$($state.RealFolder)\".StartsWith($inside, [StringComparison]::OrdinalIgnoreCase)) { return }
        }
        $dotCvf = Join-Path $Folder.FullName ".cvf"
        $manifestPath = Join-Path $dotCvf "manifest.json"
        if (-not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) {
            if (Test-Path -LiteralPath $manifestPath) { $state.Reason = ".cvf\manifest.json is not a file"; return $state }
            if (Test-IsLink (Get-Item -LiteralPath $dotCvf -Force -ErrorAction SilentlyContinue)) {
                $state.Reason = ".cvf is a link that shows no manifest"
                return $state
            }
            # A broken link throws here and is reported as unknown.
            if (Test-IsLink $Folder) { $null = [IO.Directory]::GetFileSystemEntries($Folder.FullName) }
            return
        }
        $state.RealManifest = Get-RealPath $manifestPath
        if (-not [string]::Equals($state.RealManifest, [IO.Path]::Combine($state.RealFolder, ".cvf\manifest.json"), [StringComparison]::OrdinalIgnoreCase)) {
            $state.Reason = ".cvf or manifest.json is a link to $($state.RealManifest)"
            return $state
        }
        $bytes = [IO.File]::ReadAllBytes($manifestPath)
        $manifest = [IO.StreamReader]::new([IO.MemoryStream]::new($bytes), [Text.Encoding]::UTF8, $true).ReadToEnd() | ConvertFrom-Json
        $coreMatch = Get-ManifestCoreMatch -Manifest $manifest -ProjectPath $state.RealFolder -CorePath $CorePath -RealCorePath $RealCorePath
        if ($coreMatch -eq "different") { return }
        if ($coreMatch -eq "conflict") { $state.Reason = "cvfCorePath and cvfCoreRelativePath disagree"; return $state }
        if ($coreMatch -ne "match") { $state.Reason = "manifest has no usable core path"; return $state }
        if (@($manifest.PSObject.Properties.Name) -cnotcontains "cvfCoreCommit") { $state.Reason = "manifest has no cvfCoreCommit field"; return $state }
        # An ambiguous pin cannot establish that an unlisted project is dormant.
        $null = Get-CvfPinSpan $bytes
        $pin = $manifest.cvfCoreCommit
        if ($pin -isnot [string] -or $pin -notmatch '\A[0-9a-f]{7,}\z') { $state.Reason = "cvfCoreCommit is not 7 or more hex characters"; return $state }
        if (-not $Head) { $state.Reason = "the current Core commit cannot be read"; return $state }
        if (-not $Head.StartsWith($pin, [StringComparison]::OrdinalIgnoreCase)) { return }
        $state.Kind = "dependent"
        return $state
    }
    catch { $state.Reason = "cannot be read: $($_.Exception.Message)"; return $state }
}

# The origin URL stored in the Core, or nothing when it cannot be read.
function Get-CvfCoreOrigin([string]$CorePath) {
    try { return (git "--git-dir=$(Join-Path $CorePath '.git')" config --get remote.origin.url 2>$null | Out-String).Trim() }
    catch { return "" }
}

# Test-CvfImpactScope and the functions it calls expect these from the updater:
# Get-RealPath, Test-IsLink, Get-ManifestCoreMatch and Read-ProjectList (and Write-Warn).
# Planning and the recheck only, reads only. A Core move stops every project that pins the
# current commit, so each must be named: repinned, or accepted to stay. Naming writes
# nothing; only the project list given to Get-PlannedPins does.
function Test-CvfImpactScope {
    param(
        [string]$Workspace, [string]$CorePath, [string]$RealWorkspace, [string[]]$RepinNames, $PlannedPins,
        [bool]$HasStayingList, [string]$StayingListPath, [bool]$HasExpectedCommit,
        [System.Collections.Generic.List[string]]$Problems, $Accepted
    )
    $scope = [PSCustomObject]@{ Head = ""; Origin = ""; RealCore = ""; StayingNames = @()
        Staying = @(); Scanned = $false; Dependents = @(); Undetermined = @() }
    $folders = @(Get-ChildItem -LiteralPath $Workspace -Directory -Force)
    $states = @()
    $nested = @()
    # Without a Core folder no project is running on one, so there is nothing to scan;
    # but a Core that went missing must be put back first.
    if (-not (Test-Path -LiteralPath $CorePath -PathType Container)) {
        $stranded = Get-CvfStrandedCoreProblem $Workspace $CorePath
        if ($stranded) { $Problems.Add($stranded) }
    }
    else {
        $scope.Head = Get-CvfCoreHead $CorePath
        $scope.Origin = Get-CvfCoreOrigin $CorePath
        try { $scope.RealCore = Get-RealPath $CorePath } catch { }
        $realCorePath = [IO.Path]::Combine($RealWorkspace, [IO.Path]::GetFileName($CorePath))
        $excluded = @([IO.Path]::GetFileName($CorePath), "_cvf-core-backups")
        $states = @($folders | Where-Object { $excluded -notcontains $_.Name } | ForEach-Object {
            Get-CvfProjectState -Folder $_ -Head $scope.Head -CorePath $CorePath -RealCorePath $realCorePath -RealWorkspace $RealWorkspace
        })
        $nested = @(Get-CvfNestedStates -Folders $folders -Excluded $excluded -Head $scope.Head -CorePath $CorePath -RealCorePath $realCorePath -RealWorkspace $RealWorkspace)
        # A direct child that is a link to a nested folder is that project: it is handled
        # under the direct child's name, which can be repinned.
        $direct = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
        foreach ($state in $states) { $null = $direct.Add($state.RealFolder) }
        $nested = @($nested | Where-Object { $_.Unlisted -or -not $direct.Contains($_.RealFolder) })
        $scope.Scanned = $true
        Write-Info "Project scan: direct child folders, and nested projects down to 3 folder levels below the workspace (links, .git and node_modules are not entered)."
    }
    # Listed names are matched by real folder too, so a second name for it counts.
    $repinned = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
    $staying = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
    # What lies below a named folder, also when the name is a link to somewhere else.
    $stayingTops = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
    $repinNameSet = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
    foreach ($name in $RepinNames) {
        $null = $repinNameSet.Add($name)
        $folder = @($folders | Where-Object { [string]::Equals($_.Name, $name, 'OrdinalIgnoreCase') })
        if ($folder.Count -eq 1) { try { $null = $repinned.Add((Get-RealPath $folder[0].FullName)) } catch { } }
    }
    if ($HasStayingList) {
        $seen = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
        # The owner's decision is read once. A recheck takes it from the accepted scope.
        $scope.StayingNames = @(if ($Accepted) { $Accepted.StayingNames }
            else { Read-ProjectList -Path $StayingListPath -Problems $Problems -ListName "Staying list" })
        foreach ($name in $scope.StayingNames) {
            # Brackets are allowed here only: names are compared exactly and nothing is written.
            if ([string]::IsNullOrWhiteSpace($name) -or $name.Length -ne $name.Trim().Length -or
                $name -match '\.\z' -or $name -match '[*?/\\:]') {
                $Problems.Add("Not a plain folder name in the staying list: '$name'")
                continue
            }
            if (-not $seen.Add($name)) { $Problems.Add("Listed twice in the staying list: '$name'"); continue }
            $folder = @($folders | Where-Object { [string]::Equals($_.Name, $name, 'OrdinalIgnoreCase') })
            if ($folder.Count -ne 1) { $Problems.Add("Staying list: no direct child folder of the workspace is named '$name'"); continue }
            try { $real = Get-RealPath $folder[0].FullName }
            catch { $real = $folder[0].FullName }
            $holdsNested = [bool]@($nested | Where-Object { $_.Top -eq $folder[0].Name }).Count
            # Repinning a folder does not repin projects nested in it: naming it in both
            # lists is allowed only then, and accepts that the nested ones stay.
            if (($repinNameSet.Contains($name) -or $repinned.Contains($real)) -and -not $holdsNested) {
                $Problems.Add("Named in both the project list and the staying list: '$name'")
                continue
            }
            $null = $staying.Add($real)
            $null = $stayingTops.Add($folder[0].Name)
            if (-not $holdsNested -and -not @($states | Where-Object { $_.RealFolder -eq $real }).Count) {
                Write-Warn "Staying list names a project that does not pin the current Core commit; nothing is written for it: '$($folder[0].Name)'"
            }
        }
    }
    $uncovered = @($states | Where-Object { -not $repinned.Contains($_.RealFolder) -and -not $staying.Contains($_.RealFolder) })
    $stopping = @($uncovered | Where-Object { $_.Kind -eq "dependent" })
    if ($stopping.Count) {
        Write-Warn "Projects pinned to the current Core commit $($scope.Head) and named in neither list (they stop when the Core moves):"
        foreach ($state in $stopping) { Write-Warn "  $($state.Name)" }
        $Problems.Add("$($stopping.Count) dependent project(s) named above are in neither list. Name each in -ProjectListPath (repin) or -StayingProjectListPath (stays, and stops until repinned).")
    }
    $unknown = @($uncovered | Where-Object { $_.Kind -eq "unknown" })
    if ($unknown.Count) {
        Write-Warn "Projects whose state could not be determined and that are not in the staying list:"
        foreach ($state in $unknown) { Write-Warn "  $($state.Name): $($state.Reason)" }
        $Problems.Add("$($unknown.Count) project(s) of unknown state are named above. Name each in -StayingProjectListPath, or in -ProjectListPath where its pin can be rewritten.")
    }
    $covered = { $stayingTops.Contains($_.Top) -or $staying.Contains([IO.Path]::Combine($RealWorkspace, $_.Top)) }
    $below = @($nested | Where-Object { -not (& $covered) })
    $belowPinned = @($below | Where-Object { $_.Kind -eq "dependent" })
    if ($belowPinned.Count) {
        Write-Warn "Nested projects on the current Core whose containing folder is not in the staying list (this tool cannot repin them):"
        foreach ($state in $belowPinned) { Write-Warn "  $($state.Name)" }
        $Problems.Add("$($belowPinned.Count) nested project(s) named above are not covered. Name the containing folder in -StayingProjectListPath.")
    }
    $belowUnknown = @($below | Where-Object { $_.Kind -eq "unknown" })
    if ($belowUnknown.Count) {
        Write-Warn "Nested folders whose state could not be determined and whose containing folder is not in the staying list:"
        foreach ($state in $belowUnknown) { Write-Warn "  $($state.Name): $($state.Reason)" }
        $Problems.Add("$($belowUnknown.Count) nested folder(s) of unknown state are named above. Name each containing top-level folder in -StayingProjectListPath.")
    }
    $dependents = @(($states + $nested) | Where-Object { $_.Kind -eq "dependent" })
    $undetermined = @(($states + $nested) | Where-Object { $_.Kind -eq "unknown" })
    if (($dependents.Count -or $undetermined.Count -or $PlannedPins.Count) -and -not $HasExpectedCommit) {
        $Problems.Add("-ExpectedCoreCommit <approved target commit> is required: $($dependents.Count) project(s) pin the current Core commit, $($undetermined.Count) of unknown state, $($PlannedPins.Count) pin(s) to change.")
    }
    # A project reading its pin through a link would be repinned along with its owner.
    foreach ($pin in $PlannedPins) {
        $target = Get-RealPath $pin.Path
        foreach ($state in @($states | Where-Object { $_.RealManifest -eq $target -and -not $repinned.Contains($_.RealFolder) })) {
            $Problems.Add("Repinning '$($pin.Name)' would also change the pin that '$($state.Name)' reads through a link.")
        }
    }
    $scope.Staying = @(@($states | Where-Object { $staying.Contains($_.RealFolder) -and -not $repinned.Contains($_.RealFolder) } | ForEach-Object { $_.Name }) +
        @($nested | Where-Object { -not $_.Unlisted -and (& $covered) } | ForEach-Object { $_.Name }) |
        Select-Object -Unique)
    $scope.Dependents = @($dependents | ForEach-Object { $_.Name } | Select-Object -Unique)
    $scope.Undetermined = @($undetermined | ForEach-Object { "$($_.Name) ($($_.Reason))" } | Select-Object -Unique)
    return $scope
}

# What differs from the accepted plan, asked just before the first Core folder is renamed:
# the planning checks again, with the names as planning read them (no list file is read
# again). Reads only; a recheck that cannot be completed is itself a difference. This
# narrows the window between the decision and the move. It does not make the update atomic.
# Also expects Get-PlannedPins, Test-PlannedBytes and Get-TreeItems from the updater.
function Get-CvfPlanDrift {
    param(
        $Accepted, [string]$Workspace, [string]$CorePath, [string]$RealWorkspace, [string[]]$RepinNames,
        $PlannedPins, [string[]]$WriteTargets, [string]$PackPath, [bool]$HasStayingList, [bool]$HasExpectedCommit
    )
    try {
        $problems = [System.Collections.Generic.List[string]]::new()
        $prefix = $RealWorkspace.TrimEnd("\") + "\"
        foreach ($path in $WriteTargets) {
            if (-not (Get-RealPath $path).StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase)) {
                $problems.Add("A planned write target now leaves the workspace through a link: $path")
            }
        }
        if ($PackPath) { $null = @(Get-TreeItems $PackPath) }
        if ($RepinNames.Count) {
            $null = @(Get-PlannedPins -Names $RepinNames -Workspace $Workspace -CorePath $CorePath -RealWorkspace $RealWorkspace -Problems $problems)
        }
        $now = Test-CvfImpactScope -Workspace $Workspace -CorePath $CorePath -RealWorkspace $RealWorkspace -RepinNames $RepinNames `
            -PlannedPins $PlannedPins -HasStayingList $HasStayingList -HasExpectedCommit $HasExpectedCommit -Problems $problems -Accepted $Accepted
        if ((Test-Path -LiteralPath $CorePath -PathType Container) -ne $Accepted.Scanned) {
            "Core folder $(if ($Accepted.Scanned) { 'is gone' } else { 'appeared' }) since planning: $CorePath"
        }
        foreach ($check in @(@("Head", "HEAD"), @("Origin", "origin"), @("RealCore", "folder"))) {
            $was = $Accepted.($check[0]); $is = $now.($check[0])
            if ($is -cne $was) { "Core $($check[1]) changed since planning: '$was' is now '$is' ($CorePath)" }
        }
        foreach ($name in $now.Dependents) { if ($Accepted.Dependents -notcontains $name) { "Dependent project appeared since planning: $name" } }
        foreach ($name in $Accepted.Dependents) { if ($now.Dependents -notcontains $name) { "Project no longer pins the current Core commit, or is gone: $name" } }
        foreach ($state in $now.Undetermined) { if ($Accepted.Undetermined -notcontains $state) { "State could not be determined, new since planning: $state" } }
        foreach ($state in $Accepted.Undetermined) { if ($now.Undetermined -notcontains $state) { "State no longer as planned: $state" } }
        foreach ($pin in $PlannedPins) { if (-not (Test-PlannedBytes $pin)) { "Planned manifest changed since planning: $($pin.Path)" } }
        $problems
    }
    catch { "The recheck could not be completed: $($_.Exception.Message)" }
}

# Deletes one tree this run staged. A link is removed itself, never entered; git marks its
# objects read-only; the \\?\ form reaches paths longer than 260 characters.
function Remove-CvfStagingTree([string]$LongPath) {
    $attributes = [IO.File]::GetAttributes($LongPath)
    $isFolder = [bool]($attributes -band [IO.FileAttributes]::Directory)
    if ($isFolder -and -not ($attributes -band [IO.FileAttributes]::ReparsePoint)) {
        foreach ($entry in [IO.Directory]::GetFileSystemEntries($LongPath)) { Remove-CvfStagingTree $entry }
    }
    if ($attributes -band [IO.FileAttributes]::ReadOnly) { [IO.File]::SetAttributes($LongPath, [IO.FileAttributes]::Normal) }
    if ($isFolder) { [IO.Directory]::Delete($LongPath) } else { [IO.File]::Delete($LongPath) }
}

# For a stop on drift only, where the prepared clone is not at fault: removes this run's
# clone and preserved copies (Remove-PreservedCopies of the updater), and the backup folder
# if this run created it and it is empty.
function Remove-CvfRunStaging([string]$IncomingPath, [string]$StorePath, [bool]$RemoveEmptyParent) {
    $long = if ($IncomingPath.StartsWith("\\")) { "\\?\UNC\" + $IncomingPath.Substring(2) } else { "\\?\$IncomingPath" }
    try { Remove-CvfStagingTree $long }
    catch { Write-Warn "The prepared core of this run could not be removed: $IncomingPath ($($_.Exception.Message))" }
    Remove-PreservedCopies -StorePath $StorePath -RemoveEmptyParent $RemoveEmptyParent
}

function Write-CvfPlanSummary($Scope, $PlannedPins, [string]$ExpectedCoreCommit) {
    $pins = @($PlannedPins | ForEach-Object { $_.Name })
    Write-Info "Pins to change: $(if ($pins.Count) { $pins -join ', ' } else { '(none)' })"
    Write-Info "Staying on the old pin, stopped until repinned: $(if ($Scope.Staying.Count) { $Scope.Staying -join ', ' } else { '(none)' })"
    Write-Info "Core commit: old $(if ($Scope.Head) { $Scope.Head } else { '(none)' }), expected $(if ($ExpectedCoreCommit) { $ExpectedCoreCommit } else { '(not given)' })"
    if (-not $Scope.Scanned) {
        Write-Info "Project scan: not run, because there is no Core folder yet."
        return
    }
    $none = "(none among what could be read within the scan limit)"
    Write-Info "Dependent projects found: $(if ($Scope.Dependents.Count) { $Scope.Dependents -join ', ' } else { $none })"
    Write-Info "State could not be determined: $(if ($Scope.Undetermined.Count) { $Scope.Undetermined -join ', ' } else { $none })"
    Write-Info "Scan limit: folders more than 3 levels below the workspace, .git and node_modules are not looked at, so a project there is not seen. Links are not entered; one that leads past these folders is listed as undetermined."
}

# "git status" of one working tree and of no other. A status that failed, or that said
# anything on stderr (a folder it could not open), is never read as "clean".
function Get-CvfPendingChanges([string]$Path, [string[]]$Options = @()) {
    $previous = $ErrorActionPreference
    try {
        # Windows PowerShell 5.1 throws on redirected native stderr under "Stop".
        $ErrorActionPreference = "Continue"
        $output = @(git "--git-dir=$(Join-Path $Path '.git')" "--work-tree=$Path" --no-optional-locks status --porcelain @Options 2>&1)
        $code = $LASTEXITCODE
    }
    finally { $ErrorActionPreference = $previous }
    $said = @($output | Where-Object { $_ -is [Management.Automation.ErrorRecord] } | ForEach-Object { "$_" })
    if ($code -ne 0) {
        throw "git status failed with exit code $code, so it cannot be told whether this folder is clean: $Path ($($said -join ' '))"
    }
    if ($said.Count) {
        throw "git status reported a problem, so it cannot be told whether this folder is clean: $Path ($($said -join ' '))"
    }
    $output
}

# A sharing, lock or access failure can pass once another program lets go of a file.
# Directory.Move reports "access denied" as an IOException with that HRESULT.
function Test-CvfSharingFailure($Cause) {
    if ($Cause -is [UnauthorizedAccessException]) { return $true }
    # Access denied, sharing violation, lock violation.
    return $Cause -is [IO.IOException] -and @(-2147024891, -2147024864, -2147024863) -contains $Cause.HResult
}

# Renames a folder during recovery. It never overwrites and never deletes.
function Move-CvfFolderBack([string]$Source, [string]$Destination) {
    $delays = @(200, 500, 1000)
    $attempts = 0
    $last = "(none)"
    while ($true) {
        if (-not [IO.Directory]::Exists($Source)) { $stop = "the folder is not at the recorded place, so nothing was moved"; break }
        if ([IO.Directory]::Exists($Destination) -or [IO.File]::Exists($Destination)) {
            $stop = "the destination already exists and is not overwritten"
            break
        }
        $attempts++
        try { [IO.Directory]::Move($Source, $Destination); return }
        catch {
            $cause = $_.Exception.GetBaseException()
            $last = $cause.Message
            if (-not (Test-CvfSharingFailure $cause) -or $attempts -gt $delays.Count) { $stop = "the rename failed"; break }
            Write-Warn "Rename attempt $attempts failed, trying again in $($delays[$attempts - 1]) ms: $last"
            Start-Sleep -Milliseconds $delays[$attempts - 1]
        }
    }
    throw "'$Source' was not renamed to '$Destination' after $attempts attempt(s): $stop. Last error: $last"
}

# Says where each Core is and what the owner has to do by hand when recovery could not
# put them back. Only a folder that is still at its recorded place is named for renaming.
function Write-CvfRecoveryReport([bool]$HadCore, [string]$CorePath, [string]$OldCoreAt, [string]$NewCoreAt, [string]$FailedPath, [string]$Problem) {
    $gone = "is not at the recorded place ({0}); nothing was moved from there"
    $oldThere = $HadCore -and [IO.Directory]::Exists($OldCoreAt)
    $newThere = [IO.Directory]::Exists($NewCoreAt)
    $previous = if (-not $HadCore) { "There was no previous core" }
        elseif ($oldThere) { "Previous core is at: $OldCoreAt" } else { "The previous core $($gone -f $OldCoreAt)" }
    $replacement = if ($newThere) { "New core is at: $NewCoreAt" } else { "The new core $($gone -f $NewCoreAt)" }
    Write-Warn "Core folders not put back ($Problem). $previous. $replacement"
    $steps = @()
    if ($newThere -and $NewCoreAt -eq $CorePath) { $steps += "rename '$CorePath' to '$FailedPath'" }
    if ($oldThere -and $OldCoreAt -ne $CorePath) { $steps += "rename '$OldCoreAt' to '$CorePath'" }
    if ($steps.Count) {
        Write-Warn "Manual recovery: close the programs that use these folders, move aside anything already at a destination, then $($steps -join ', then ')."
    }
    else { Write-Warn "Manual recovery: no rename can be given. Find the folders named above before changing anything, and delete nothing." }
}
