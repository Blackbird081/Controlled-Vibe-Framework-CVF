param(
    [Parameter(Mandatory = $true)]
    [string]$WorkspaceRoot,

    [string]$OverlaySourcePath = "",

    [switch]$UpdateProjectManifests,

    # UTF-8 JSON array naming the direct child folders whose pins are updated.
    [string]$ProjectListPath = "",

    # Same format: projects whose owner accepts that they stay on the old pin and stop.
    [string]$StayingProjectListPath = "",

    [string]$ExpectedCoreCommit = "",

    [switch]$AllowPendingCoreBackup
)

$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "lib\CvfWorkspaceRules.ps1")
$publicRemote = "https://github.com/Blackbird081/Controlled-Vibe-Framework-CVF.git"
$requiredPublicCoreFiles = @(
    "AGENTS.md",
    "AGENT_HANDOFF.md",
    "docs\reference\CVF_WORKSPACE_RULES.md",
    "governance\toolkit\05_OPERATION\CVF_DOWNSTREAM_AGENTS_TEMPLATE.md",
    "scripts\check_cvf_workspace_agent_enforcement.ps1",
    "scripts\install_cvf_workspace_root_wrappers.ps1",
    "scripts\sync_cvf_workspace_public_profile.ps1",
    "scripts\get_cvf_workspace_status.ps1",
    "scripts\repair_cvf_workspace.ps1",
    "scripts\manage_cvf_workspace.ps1",
    "scripts\ingest_cvf_downstream_knowledge.ps1",
    "scripts\new-cvf-workspace.ps1",
    "scripts\update_cvf_workspace_public_core.ps1",
    "scripts\write_cvf_workspace_web_evidence_bridge.ps1",
    "scripts\lib\CvfWorkspaceRules.ps1",
    "scripts\lib\downstream_catalog\CvfDownstreamCatalogLib.ps1",
    "scripts\lib\downstream_catalog\CvfDownstreamBootstrapContent.ps1",
    "scripts\lib\downstream_catalog\CvfWorkspaceDoctorLiveReadiness.ps1",
    "scripts\lib\downstream_catalog\manage_cvf_downstream_catalog.ps1",
    "scripts\lib\downstream_catalog\schemas\ARTIFACT_REGISTRY.schema.json",
    "scripts\lib\downstream_catalog\schemas\MODULE_REGISTRY.schema.json",
    "governance\toolkit\05_OPERATION\downstream_catalog\CVF_DOWNSTREAM_CATALOG_GUARD.md"
)

function Write-Info([string]$Message) { Write-Host "[INFO] $Message" -ForegroundColor Cyan }
function Write-Ok([string]$Message) { Write-Host "[OK]   $Message" -ForegroundColor Green }
function Write-Warn([string]$Message) { Write-Host "[WARN] $Message" -ForegroundColor Yellow }

function Assert-PathInsideWorkspace([string]$Path, [string]$Workspace) {
    $resolved = [System.IO.Path]::GetFullPath($Path)
    $workspacePrefix = [System.IO.Path]::GetFullPath($Workspace).TrimEnd("\") + "\"
    if (-not $resolved.StartsWith($workspacePrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
        throw "Refusing filesystem move outside workspace root: $resolved"
    }
    return $resolved
}

# Workspace files a run may change or create, besides a rule pack: the root wrapper
# installers' targets, the rules file and the public profile's root templates.
$workspaceGuides = @("CVF_WORKSPACE_USER_GUIDE.md", "CVF_WORKSPACE_HUONG_DAN_SU_DUNG.md", "CVF_WORKSPACE_CLASSIFICATION_GUIDE.md")
$workspaceArtifacts = @(
    "WORKSPACE_RULES.md", "WORKSPACE_PROJECT_ENFORCEMENT_BASELINE.json", "New-CVF-Governed-Project.ps1", "Run-CVF-NewProject-Enforcement.ps1",
    "Update-CVF-Workspace.ps1", "Update-CVF-Workspace-Public-Profile.ps1", "Test-CVF-Workspace.ps1", "Repair-CVF-Workspace.ps1",
    "Manage-CVF-Workspace.ps1", "Get-CVF-Workspace-OverlayProfiles.ps1", "Update-CVF-Workspace-Overlay.ps1",
    "CVF_WORKSPACE_OVERLAY_STATUS.json", ".agents\workflows\cvf-onboard.md", ".agents\workflows\pre-commit-check.md"
)
$profileArtifacts = @("CVF_WORKSPACE_MEMORY.md", "AGENT_HANDOFF.md", "CVF_RULE_PACKS\ACTIVE_RULE_PACK.json")

function Test-IsLink($Item) { return @("Junction", "SymbolicLink") -contains $Item.LinkType }

# Follows junctions and symbolic links, as activation does for a project folder.
function Get-RealPath([string]$Path, [int]$Depth = 0) {
    $full = [IO.Path]::GetFullPath($Path)
    $parent = [IO.Path]::GetDirectoryName($full)
    if (-not $parent) { return $full }
    $current = [IO.Path]::Combine((Get-RealPath $parent $Depth), [IO.Path]::GetFileName($full))
    $item = Get-Item -LiteralPath $current -Force -ErrorAction SilentlyContinue
    if (-not (Test-IsLink $item)) { return $current }
    $target = [string]@($item.Target)[0]
    # Volume mounts and device paths are not followed: stop instead of guessing.
    if ($Depth -ge 32 -or -not $target -or $target -match '\?|^Volume\{|^\\(?!\\)') { throw "Cannot determine the real target of the link: $current" }
    return Get-RealPath ([IO.Path]::Combine([IO.Path]::GetDirectoryName($current), $target)) ($Depth + 1)
}

# Which Core does a project manifest name? A relative path is resolved from the project's
# real folder, as cvf_workspace_activation.py does; every field present must agree.
function Get-ManifestCoreMatch($Manifest, [string]$ProjectPath, [string]$CorePath, [string]$RealCorePath) {
    $names = @($Manifest.PSObject.Properties.Name)
    $matched = @()
    if ($names -contains "cvfCorePath") {
        $value = $Manifest.cvfCorePath
        if ($value -isnot [string] -or [string]::IsNullOrWhiteSpace($value)) { return "unusable" }
        try { $matched += ((Get-CvfComparablePath $value) -eq $CorePath) } catch { return "unusable" }
    }
    if ($names -ccontains "cvfCoreRelativePath") {
        $value = $Manifest.cvfCoreRelativePath
        if ($value -isnot [string] -or [string]::IsNullOrWhiteSpace($value)) { return "unusable" }
        try {
            $resolved = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine($ProjectPath, $value)).TrimEnd("\")
            # Follow links above the last name only: this run replaces the Core folder itself.
            $parent = [System.IO.Path]::GetDirectoryName($resolved)
            if ($resolved -ne $RealCorePath -and $parent) { $resolved = [System.IO.Path]::Combine((Get-RealPath $parent), [System.IO.Path]::GetFileName($resolved)) }
        }
        catch { return "unusable" }
        $matched += ($resolved -eq $RealCorePath)
    }
    if ($matched.Count -eq 0) { return "unusable" }
    if ($matched -notcontains $false) { return "match" }
    if ($matched -contains $true) { return "conflict" }
    return "different"
}

function Read-ProjectList([string]$Path, $Problems, [string]$ListName = "Project list") {
    try {
        $full = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Path)
        $text = [Text.UTF8Encoding]::new($false, $true).GetString([IO.File]::ReadAllBytes($full)).TrimStart([char]0xFEFF)
    }
    catch { $Problems.Add("Cannot read the $($ListName.ToLower()) as UTF-8: '$Path' : $($_.Exception.Message)"); return }
    # Checked as text first: Windows PowerShell accepts loose JSON and blurs array shapes.
    $entry = '"(?:[^"\\\x00-\x1f]|\\["\\/bfnrt]|\\u[0-9a-fA-F]{4})*"'
    $gap = '[ \t\r\n]*'
    if ($text -cnotmatch "\A$gap\[$gap(?:$entry(?:$gap,$gap$entry)*)?$gap\]$gap\z") {
        $Problems.Add("$ListName is not a JSON array of folder names: $full")
        return
    }
    $names = @((ConvertFrom-Json -InputObject "{`"names`":$text}").names)
    if ($names.Count -eq 0) { $Problems.Add("$ListName is empty: $full") }
    $names
}

# Planning reads only. Each listed project must be safe to update; every problem is collected.
function Get-PlannedPins([string[]]$Names, [string]$Workspace, [string]$CorePath, [string]$RealWorkspace, $Problems) {
    $realCorePath = [IO.Path]::Combine($RealWorkspace, [IO.Path]::GetFileName($CorePath))
    $reserved = @([IO.Path]::GetFileName($CorePath), "_cvf-core-backups")
    $folders = @(Get-ChildItem -LiteralPath $Workspace -Directory -Force)
    $listed = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
    $targets = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
    foreach ($name in $Names) {
        if ([string]::IsNullOrWhiteSpace($name) -or $name.Length -ne $name.Trim().Length -or
            $name -match '\.\z' -or $name -match '[*?\[\]/\\:]') {
            $Problems.Add("Not a plain folder name in the project list: '$name'")
            continue
        }
        if (-not $listed.Add($name)) { $Problems.Add("Listed twice in the project list: '$name'"); continue }
        if ($reserved -contains $name) { $Problems.Add("Listed name is the Core or the backup folder: '$name'"); continue }
        # Ordinal: the culture comparison of -eq also matches names NTFS keeps apart.
        $folder = @($folders | Where-Object { [string]::Equals($_.Name, $name, 'OrdinalIgnoreCase') })
        if ($folder.Count -ne 1) { $Problems.Add("No direct child folder of the workspace is named '$name'"); continue }
        $manifestPath = Join-Path $folder[0].FullName ".cvf\manifest.json"
        if (-not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) { $Problems.Add("Listed project has no .cvf\manifest.json: '$name'"); continue }
        try {
            $real = @($folder[0].FullName, (Split-Path -Parent $manifestPath), $manifestPath | ForEach-Object { Get-RealPath $_ })
            if (@($real | Where-Object { -not $_.StartsWith($RealWorkspace.TrimEnd("\") + "\", [StringComparison]::OrdinalIgnoreCase) }).Count) {
                $Problems.Add("Refusing a project that leaves the workspace through a link: $manifestPath")
                continue
            }
            if (@($reserved | Where-Object { "$($real[2])\".StartsWith([IO.Path]::Combine($RealWorkspace, $_) + "\", [StringComparison]::OrdinalIgnoreCase) }).Count) {
                $Problems.Add("Listed name leads into the Core or the backup folder: '$name'")
                continue
            }
            # A linked .cvf or manifest would write the pin of a project that was not listed.
            if (-not [string]::Equals($real[2], [IO.Path]::Combine($real[0], ".cvf\manifest.json"), [StringComparison]::OrdinalIgnoreCase)) {
                $Problems.Add("Listed project's manifest is not the project's own .cvf\manifest.json: '$name' leads to $($real[2])")
                continue
            }
            if (-not $targets.Add($real[2])) { $Problems.Add("Two listed names are the same folder: '$name'"); continue }
            $linkProblem = Get-CvfHardLinkProblem $manifestPath
            if ($linkProblem) { $Problems.Add($linkProblem); continue }
            $bytes = [IO.File]::ReadAllBytes($manifestPath)
            $manifest = [IO.StreamReader]::new([IO.MemoryStream]::new($bytes), [Text.Encoding]::UTF8, $true).ReadToEnd() | ConvertFrom-Json
        }
        catch { $Problems.Add("Cannot determine the real location or content of ${manifestPath}: $($_.Exception.Message)"); continue }
        $coreMatch = Get-ManifestCoreMatch -Manifest $manifest -ProjectPath $real[0] -CorePath $CorePath -RealCorePath $realCorePath
        if ($coreMatch -ne "match") {
            $reason = @{
                different = "Manifest names a different core path"
                conflict  = "Conflict: cvfCorePath and cvfCoreRelativePath disagree"
                unusable  = "Manifest has no usable core path (cvfCorePath or cvfCoreRelativePath missing or invalid)"
            }[$coreMatch]
            $Problems.Add("${reason}: $manifestPath")
            continue
        }
        $problem = Get-CvfPinProblem $manifest $manifestPath $publicRemote; if ($problem) { $Problems.Add($problem); continue }
        try {
            [IO.File]::Open($manifestPath, 'Open', 'ReadWrite', 'ReadWrite').Dispose()
            [PSCustomObject]@{ Name = $folder[0].Name; Path = $manifestPath; Manifest = $manifest; Bytes = $bytes }
        }
        catch { $Problems.Add("Manifest is not writable: $manifestPath") }
    }
}

function Test-PlannedBytes($Pin) {
    try { return [Linq.Enumerable]::SequenceEqual([byte[]]$Pin.Bytes, [byte[]][IO.File]::ReadAllBytes($Pin.Path)) }
    catch { return $false }
}

# The rule pack and everything below it. A link there stops the run: the profile refresh
# deletes that folder recursively.
function Get-TreeItems([string]$Path) {
    $item = Get-Item -LiteralPath $Path -Force -ErrorAction SilentlyContinue
    if (-not $item) { return }
    if (Test-IsLink $item) { throw "Refusing a linked rule pack entry: $Path" }
    $item
    if ($item.PSIsContainer) { Get-ChildItem -LiteralPath $Path -Force | ForEach-Object { Get-TreeItems $_.FullName } }
}

# index.txt lists every planned file: its copy, or "absent" for one the run may create.
function Save-Originals([string[]]$Paths, [string]$StorePath) {
    New-Item -ItemType Directory -Path $StorePath | Out-Null
    $index = @()
    foreach ($path in $Paths) {
        $copy = $null
        if (Test-Path -LiteralPath $path -PathType Leaf) {
            $copy = Join-Path $StorePath "$($index.Count).bin"
            [IO.File]::WriteAllBytes($copy, [IO.File]::ReadAllBytes($path))
        }
        $index += "$(if ($copy) { Split-Path -Leaf $copy } else { 'absent' })`t$path"
        [PSCustomObject]@{ Path = $path; Copy = $copy }
    }
    Set-Content -LiteralPath (Join-Path $StorePath "index.txt") -Value $index -Encoding utf8
}

function Test-Unchanged($Original) {
    try {
        if (-not (Test-Path -LiteralPath $Original.Path -PathType Leaf)) { return -not $Original.Copy }
        return $Original.Copy -and [System.Linq.Enumerable]::SequenceEqual(
            [byte[]][IO.File]::ReadAllBytes($Original.Copy), [byte[]][IO.File]::ReadAllBytes($Original.Path))
    }
    catch { return $false }
}

# Puts each file back and returns those that still differ from before the run.
function Restore-Originals($Originals) {
    foreach ($original in $Originals) {
        if (Test-Unchanged $original) { continue }
        try {
            if ($original.Copy) {
                [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($original.Path)) | Out-Null
                $bytes = [IO.File]::ReadAllBytes($original.Copy)
                $stream = [IO.File]::Open($original.Path, 'OpenOrCreate', 'Write', 'Read')
                try { $stream.SetLength(0); $stream.Write($bytes, 0, $bytes.Length) } finally { $stream.Dispose() }
            }
            else { [IO.File]::Delete($original.Path) }
        }
        catch { Write-Warn "Could not restore $($original.Path): $($_.Exception.Message)" }
        if (-not (Test-Unchanged $original)) { $original }
    }
}

function Remove-PreservedCopies([string]$StorePath, [bool]$RemoveEmptyParent) {
    try { if (Test-Path -LiteralPath $StorePath) { [IO.Directory]::Delete($StorePath, $true) } }
    catch { Write-Warn "Preserved copies could not be removed: $StorePath" }
    # The non-recursive delete leaves a backup folder that still holds anything.
    if ($RemoveEmptyParent) { try { [IO.Directory]::Delete([IO.Path]::GetDirectoryName($StorePath)) } catch { } }
}

# Refused before anything in the workspace is read. The parameter is kept so that an old
# caller gets this refusal, whatever value it passes.
if ($PSBoundParameters.ContainsKey("OverlaySourcePath")) {
    throw "CVF_OVERLAY_INTO_CORE_BLOCKED: -OverlaySourcePath is refused. An overlay leaves the shared Core with changed files, and project activation needs a clean Core, so repinned projects would fail. Update stopped before any write; nothing was written."
}

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    throw "git is required but was not found in PATH."
}

$workspaceResolved = [System.IO.Path]::GetFullPath($WorkspaceRoot)
if (-not (Test-Path -LiteralPath $workspaceResolved -PathType Container)) {
    throw "Workspace root not found: $workspaceResolved"
}

$corePath = Assert-PathInsideWorkspace -Path (Join-Path $workspaceResolved ".Controlled-Vibe-Framework-CVF") -Workspace $workspaceResolved
$backupRoot = Assert-PathInsideWorkspace -Path (Join-Path $workspaceResolved "_cvf-core-backups") -Workspace $workspaceResolved
$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$backupPath = Assert-PathInsideWorkspace -Path (Join-Path $backupRoot ".Controlled-Vibe-Framework-CVF-$timestamp") -Workspace $workspaceResolved
$workspaceWrapperInstallerPath = Join-Path $corePath "scripts\install_cvf_workspace_root_wrappers.ps1"
$activeProfilePath = Join-Path $workspaceResolved "CVF_RULE_PACKS\ACTIVE_RULE_PACK.json"

Write-Info "Workspace root: $workspaceResolved"
Write-Info "Public remote:  $publicRemote"

# Plan. Nothing is written until every intended change has been listed and checked.
$realWorkspace = Get-RealPath $workspaceResolved
$problems = [System.Collections.Generic.List[string]]::new()
$plannedPins = @()
$names = @()
if ($UpdateProjectManifests.IsPresent -ne $PSBoundParameters.ContainsKey("ProjectListPath")) {
    $problems.Add("-UpdateProjectManifests and -ProjectListPath are used together or not at all.")
}
elseif ($UpdateProjectManifests) {
    $names = @(Read-ProjectList -Path $ProjectListPath -Problems $problems)
    $plannedPins = @(Get-PlannedPins -Names $names -Workspace $workspaceResolved -CorePath $corePath -RealWorkspace $realWorkspace -Problems $problems)
}
if ($PSBoundParameters.ContainsKey("ExpectedCoreCommit") -and $ExpectedCoreCommit -cnotmatch '\A[0-9a-f]{40}\z') {
    $problems.Add("-ExpectedCoreCommit must be 40 lowercase hex characters: '$ExpectedCoreCommit'")
}
$scope = Test-CvfImpactScope -Workspace $workspaceResolved -CorePath $corePath -RealWorkspace $realWorkspace -RepinNames $names `
    -PlannedPins $plannedPins -HasStayingList $PSBoundParameters.ContainsKey("StayingProjectListPath") -StayingListPath $StayingProjectListPath `
    -HasExpectedCommit $PSBoundParameters.ContainsKey("ExpectedCoreCommit") -Problems $problems
$profileName = $null
$packPath = $null
if (Test-Path -LiteralPath $activeProfilePath -PathType Leaf) {
    $activeProfile = Get-Content -LiteralPath $activeProfilePath -Raw -Encoding utf8 | ConvertFrom-Json
    if (@("public-free", "paid-user-safe") -contains $activeProfile.activeProfile) {
        $profileName = $activeProfile.activeProfile
        $packPath = Join-Path $workspaceResolved "CVF_RULE_PACKS\$profileName"
    }
}
$packItems = @()
try { if ($packPath) { $packItems = @(Get-TreeItems $packPath) } }
catch { $problems.Add($_.Exception.Message) }
$packFolders = @($packItems | Where-Object { $_.PSIsContainer } | ForEach-Object { $_.FullName })
$plannedNames = $workspaceArtifacts + $workspaceGuides
foreach ($guide in $workspaceGuides) {
    # The installers never overwrite a local .new copy; they create the next free one.
    $candidate = "$guide.new"
    for ($version = 2; Test-Path -LiteralPath (Join-Path $workspaceResolved $candidate); $version++) { $candidate = "$guide.new.$version" }
    $plannedNames += $candidate
}
if ($packPath) { $plannedNames += $profileArtifacts }
$plannedFiles = @($plannedNames | ForEach-Object { Join-Path $workspaceResolved $_ }) +
    @($packItems | Where-Object { -not $_.PSIsContainer } | ForEach-Object { $_.FullName }) +
    @($plannedPins | ForEach-Object { $_.Path })
$realPrefix = $realWorkspace.TrimEnd("\") + "\"
foreach ($path in $plannedFiles + $backupRoot) {
    try {
        if (-not (Get-RealPath $path).StartsWith($realPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
            $problems.Add("Refusing to write through a link that leaves the workspace: $path")
        }
    }
    catch { $problems.Add($_.Exception.Message) }
}
if ($problems.Count -gt 0) {
    $problems | ForEach-Object { Write-Warn $_ }
    Write-Warn "The project lists record the owner's decision; they do not grant it."
    throw "Update stopped before any write: $($problems.Count) problem(s) listed above."
}
# The only folders outside a rule pack that the installers create.
$absentFolders = @(".agents\workflows", ".agents" | ForEach-Object { Join-Path $workspaceResolved $_ } | Where-Object { -not (Test-Path -LiteralPath $_) })
Write-Info "Planned project pins: $($plannedPins.Count)"
Write-CvfPlanSummary -Scope $scope -PlannedPins $plannedPins -ExpectedCoreCommit $ExpectedCoreCommit

# A process whose current directory is inside the Core cannot rename it.
Set-Location -LiteralPath $workspaceResolved
[Environment]::CurrentDirectory = $workspaceResolved

$hadCore = Test-Path -LiteralPath $corePath -PathType Container
if ($hadCore) {
    try { $pending = Get-CvfPendingChanges $corePath }
    catch { throw "Update stopped before any write. $($_.Exception.Message)" }
    if ($pending) {
        if (-not $AllowPendingCoreBackup) {
            throw "Existing hidden core has pending changes. Review them before migration, or rerun with -AllowPendingCoreBackup to preserve them in a backup: $corePath"
        }
        Write-Warn "Existing hidden core has pending changes; preserving them in backup before replacement."
    }
}

$hadBackupRoot = Test-Path -LiteralPath $backupRoot -PathType Container
$preservePath = Join-Path $backupRoot ("preserved-$timestamp-" + [guid]::NewGuid().ToString("N").Substring(0, 8))
$originals = @()

# The new Core is prepared and checked in its own folder before the old one is touched.
# The short name keeps every path in it no longer than in the Core itself.
$runId = [guid]::NewGuid().ToString("N").Substring(0, 8)
$incomingPath = Assert-PathInsideWorkspace -Path (Join-Path $backupRoot "in-$runId") -Workspace $workspaceResolved
if (Test-Path -LiteralPath $backupPath) { $backupPath += "-$runId" }
try {
    Write-Info "Cloning latest public core..."
    git -c core.longpaths=true clone $publicRemote $incomingPath
    if ($LASTEXITCODE -ne 0) {
        throw "git clone failed with exit code $LASTEXITCODE"
    }
    git -C $incomingPath config core.longpaths true
    if ($LASTEXITCODE -ne 0) {
        throw "failed to persist core.longpaths for the hidden public core"
    }

    $missing = @($requiredPublicCoreFiles | Where-Object {
        -not (Test-Path -LiteralPath (Join-Path $incomingPath $_) -PathType Leaf)
    })
    if ($missing.Count -gt 0) {
        throw "Fresh public core is missing required workspace kit files: $($missing -join ', ')"
    }

    $coreCommit = (git -C $incomingPath rev-parse HEAD | Out-String).Trim()
    if ($coreCommit -cnotmatch '\A[0-9a-f]{40}\z') {
        throw "Public core HEAD is not a full 40-character commit hash: '$coreCommit'"
    }
    # The stored URL, not "remote get-url", which applies the user's insteadOf rewrites.
    $origin = (git -C $incomingPath config --get remote.origin.url | Out-String).Trim()
    if ($origin -cne $publicRemote) {
        throw "Prepared core origin is not the public remote: '$origin'"
    }
    if ($ExpectedCoreCommit -and $coreCommit -cne $ExpectedCoreCommit) {
        throw "Prepared core HEAD $coreCommit is not the expected $ExpectedCoreCommit"
    }
    Write-LocalWorkspaceRules -Workspace $workspaceResolved -CorePath $incomingPath -PublicRemote $publicRemote -ValidateOnly
    # The right commit can still come with a changed tree, which activation refuses.
    $unclean = @(Get-CvfPendingChanges $incomingPath @("--untracked-files=normal"))
    if ($unclean.Count) {
        throw "Prepared core is not clean: $($unclean.Count) changed or new path(s), first '$($unclean[0])'. The old Core was not touched."
    }
    $coreCommitShort = (git -C $incomingPath rev-parse --short HEAD).Trim()
    Write-Ok "Public core ready at commit: $coreCommitShort"
}
catch {
    if (Test-Path -LiteralPath $incomingPath) { Write-Warn "Failed prepared core is kept at: $incomingPath" }
    elseif (-not $hadBackupRoot) { try { [IO.Directory]::Delete($backupRoot) } catch { } }
    throw
}
foreach ($pin in $plannedPins) { Write-Info "Pin $($pin.Name): $($pin.Manifest.cvfCoreCommit) -> $coreCommit" }

# Where each Core is now; recovery goes by these records, not by which folders exist.
$oldCoreAt = $corePath
$newCoreAt = $incomingPath
$writtenPins = @()
$profileStarted = $false
$rulesWritten = $false
$drift = @()

try {
    # Originals reach disk before the first change to a workspace file or the old Core.
    $originals = @(Save-Originals -Paths $plannedFiles -StorePath $preservePath)
    # The scope was decided before the clone, so it is asked again here, last before the
    # first rename. This narrows the window; it does not make the update atomic.
    $drift = @(Get-CvfPlanDrift -Accepted $scope -Workspace $workspaceResolved -CorePath $corePath -RealWorkspace $realWorkspace `
        -RepinNames $names -PlannedPins $plannedPins -WriteTargets ($plannedFiles + $backupRoot) -PackPath $packPath `
        -HasStayingList $PSBoundParameters.ContainsKey("StayingProjectListPath") -HasExpectedCommit $PSBoundParameters.ContainsKey("ExpectedCoreCommit"))
    if ($drift.Count) {
        throw "Update stopped before any Core folder was renamed: $($drift.Count) difference(s) from the accepted plan, listed above. No manifest or workspace file was changed."
    }
    # Directory.Move renames or fails; Move-Item can leave a folder in use half moved.
    if ($hadCore) {
        Write-Info "Backing up hidden core to: $backupPath"
        [IO.Directory]::Move($corePath, $backupPath)
        $oldCoreAt = $backupPath
        Write-Ok "Existing hidden core backed up"
    }
    [IO.Directory]::Move($incomingPath, $corePath)
    $newCoreAt = $corePath

    # The public installer fills a missing rules file from a generic template, so the full
    # local file (Core path, remote, projects, update commands) is written before it runs.
    if (-not (Test-Path -LiteralPath (Join-Path $workspaceResolved "WORKSPACE_RULES.md"))) {
        Write-LocalWorkspaceRules -Workspace $workspaceResolved -CorePath $corePath -PublicRemote $publicRemote
    }
    if (Test-Path -LiteralPath $workspaceWrapperInstallerPath -PathType Leaf) {
        & powershell -ExecutionPolicy Bypass -File $workspaceWrapperInstallerPath -WorkspaceRoot $workspaceResolved
        if ($LASTEXITCODE -ne 0) {
            throw "Workspace wrapper installer failed with exit code $LASTEXITCODE : $workspaceWrapperInstallerPath"
        }
    }
    else {
        Write-Warn "Workspace wrapper installer not found: $workspaceWrapperInstallerPath"
    }
    if ($profileName) {
        $profileScript = Join-Path $corePath "scripts\sync_cvf_workspace_public_profile.ps1"
        $profileStarted = $true
        & powershell -ExecutionPolicy Bypass -File $profileScript -WorkspaceRoot $workspaceResolved -ProfileName $profileName
        if ($LASTEXITCODE -ne 0) {
            throw "Public profile refresh failed with exit code $LASTEXITCODE"
        }
    }

    $rulesWritten = $true
    Write-LocalWorkspaceRules -Workspace $workspaceResolved -CorePath $corePath -PublicRemote $publicRemote

    foreach ($pin in $plannedPins) {
        if (-not (Test-PlannedBytes $pin)) { throw "Manifest was changed by another process since planning: $($pin.Path)" }
        $linkProblem = Get-CvfHardLinkProblem $pin.Path
        if ($linkProblem) { throw $linkProblem }
        $writtenPins += $pin.Path
        $manifest = $pin.Manifest
        $manifest.cvfCoreCommit = $coreCommit
        $manifest | Add-Member -NotePropertyName cvfPublicRemote -NotePropertyValue $publicRemote -Force
        $manifest | Add-Member -NotePropertyName publicCoreFreshnessRequired -NotePropertyValue $true -Force
        $manifest | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $pin.Path -Encoding utf8
        Write-Ok "Updated manifest pin: $($pin.Path)"
    }
}
catch {
    $failure = $_
    # Nothing was moved or written yet, so there is nothing to restore.
    if ($drift.Count) {
        $drift | ForEach-Object { Write-Warn $_ }
        Remove-CvfRunStaging -IncomingPath $incomingPath -StorePath $preservePath -RemoveEmptyParent (-not $hadBackupRoot)
        throw $failure
    }
    $differs = @()
    $coreProblem = $null
    try {
        if ($newCoreAt -eq $corePath) {
            $failedPath = Assert-PathInsideWorkspace -Path (Join-Path $backupRoot ".Controlled-Vibe-Framework-CVF-failed-$timestamp") -Workspace $workspaceResolved
            if (Test-Path -LiteralPath $failedPath) { $failedPath += "-$runId" }
            Write-Warn "Preserving failed replacement clone at: $failedPath"
            Move-CvfFolderBack $corePath $failedPath
            $newCoreAt = $failedPath
        }
        if ($oldCoreAt -eq $backupPath) {
            Write-Warn "Restoring backed-up hidden core after migration failure"
            Move-CvfFolderBack $backupPath $corePath
            $oldCoreAt = $corePath
        }
    }
    catch { $coreProblem = $_.Exception.Message }
    if ($newCoreAt -eq $incomingPath) { Write-Warn "Prepared core is kept at: $incomingPath" }
    # A manifest this run never wrote holds nothing of ours: name a change, never undo it.
    foreach ($pin in $plannedPins) {
        if ($writtenPins -contains $pin.Path) { continue }
        $originals = @($originals | Where-Object { $_.Path -ne $pin.Path })
        if (-not (Test-PlannedBytes $pin)) { Write-Warn "Changed by another process and left as it is: $($pin.Path)" }
    }
    # The installers only create these when missing: a change to an existing one is not theirs.
    $createOnly = @("AGENT_HANDOFF.md", "CVF_WORKSPACE_MEMORY.md", "WORKSPACE_PROJECT_ENFORCEMENT_BASELINE.json") + $workspaceGuides
    # A new installer adds the shared Core warning to an existing rules file; that alone is this run's.
    if (-not $rulesWritten -and -not (Test-CvfSharedCoreMergeOnly $originals (Join-Path $workspaceResolved "WORKSPACE_RULES.md"))) { $createOnly += "WORKSPACE_RULES.md" }
    $createOnly = @($createOnly | ForEach-Object { Join-Path $workspaceResolved $_ })
    $originals = @(foreach ($original in $originals) {
        if ($original.Copy -and $createOnly -contains $original.Path -and -not (Test-Unchanged $original)) {
            Write-Warn "Changed by another process and left as it is: $($original.Path)"
        }
        else { $original }
    })
    # Without a complete set of originals nothing was changed, so nothing is touched.
    if ($originals.Count -gt 0) {
        $newFolders = @($absentFolders)
        # The profile refresh rebuilds its pack folder: anything new there is this run's.
        try {
            foreach ($item in @(if ($packPath -and $profileStarted) { Get-TreeItems $packPath })) {
                if (-not $item.PSIsContainer -and $plannedFiles -notcontains $item.FullName) {
                    $originals += [PSCustomObject]@{ Path = $item.FullName; Copy = $null }
                }
                elseif ($item.PSIsContainer -and $packFolders -notcontains $item.FullName) { $newFolders += $item.FullName }
            }
        }
        catch { Write-Warn "Could not list the rule pack: $($_.Exception.Message)" }
        $differs = @(Restore-Originals $originals)
        foreach ($folder in ($newFolders | Sort-Object -Property Length -Descending)) { try { [IO.Directory]::Delete($folder) } catch { } }
        foreach ($folder in $packFolders) { [IO.Directory]::CreateDirectory($folder) | Out-Null }
    }
    if ($differs.Count -gt 0 -or $coreProblem) {
        Write-Warn "Restore incomplete. Preserved copies are kept in: $preservePath (index.txt lists them)"
        foreach ($original in $differs) {
            $kept = if ($original.Copy) { "preserved copy: $($original.Copy)" } else { "created by this run" }
            Write-Warn "Still differs: $($original.Path) ($kept)"
        }
        if ($coreProblem) { Write-CvfRecoveryReport $hadCore $corePath $oldCoreAt $newCoreAt $failedPath $coreProblem }
    }
    else {
        Remove-PreservedCopies -StorePath $preservePath -RemoveEmptyParent (-not $hadBackupRoot)
    }
    throw $failure
}

Remove-PreservedCopies -StorePath $preservePath -RemoveEmptyParent (-not $hadBackupRoot)
Write-Host ""
Write-Ok "Workspace public-core reconciliation complete."
Write-Host "Run the workspace doctor for each bootstrapped project:" -ForegroundColor Yellow
Write-Host "  powershell -ExecutionPolicy Bypass -File `"$corePath\scripts\check_cvf_workspace_agent_enforcement.ps1`" -ProjectPath `"<project-path>`""
