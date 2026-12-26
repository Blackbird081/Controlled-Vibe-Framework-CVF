param(
    [Parameter(Mandatory = $true)]
    [string]$WorkspaceRoot,

    [ValidateSet("Status", "Update", "Repair")]
    [string]$Action = "Status",

    [switch]$CheckRemote,

    [switch]$RunGate,

    [switch]$Json,

    # The five below belong to -Action Update and are passed to the updater.
    [switch]$UpdateProjectManifests,

    [string]$ProjectListPath = "",

    [string]$StayingProjectListPath = "",

    [string]$ExpectedCoreCommit = "",

    [switch]$AllowPendingCoreBackup
)

$ErrorActionPreference = "Stop"
$updateOnly = "UpdateProjectManifests", "ProjectListPath", "StayingProjectListPath", "ExpectedCoreCommit", "AllowPendingCoreBackup"
$misplaced = @($PSBoundParameters.Keys | Where-Object { $updateOnly -contains $_ })
if ($Action -ne "Update" -and $misplaced.Count) {
    throw "-$($misplaced -join ', -') belongs to -Action Update and is refused for -Action $Action."
}
$workspaceResolved = [System.IO.Path]::GetFullPath($WorkspaceRoot)
$corePath = Join-Path $workspaceResolved ".Controlled-Vibe-Framework-CVF"
$scriptMap = @{
    Status = "get_cvf_workspace_status.ps1"
    Update = "update_cvf_workspace_public_core.ps1"
    Repair = "repair_cvf_workspace.ps1"
}
$target = Join-Path $corePath ("scripts\" + $scriptMap[$Action])
if (-not (Test-Path -LiteralPath $target -PathType Leaf)) {
    throw "Workspace management source not found: $target"
}
# An updater from before the scope check would move the Core and name no project.
if ($Action -eq "Update") {
    $updater = Get-Command -Name $target -CommandType ExternalScript -ErrorAction SilentlyContinue
    if (-not $updater -or -not $updater.Parameters.ContainsKey("StayingProjectListPath")) {
        throw "The hidden CVF core is older than the shared-Core scope check, so nothing was changed. Run the first update with scripts\update_cvf_workspace_public_core.ps1 from a reviewed copy of the new Core, with the project lists (-UpdateProjectManifests -ProjectListPath, -StayingProjectListPath) and -ExpectedCoreCommit; never by pulling in place."
    }
}

$arguments = @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", $target, "-WorkspaceRoot", $workspaceResolved)
if ($Action -eq "Status") {
    if ($CheckRemote) { $arguments += "-CheckRemote" }
    if ($Json) { $arguments += "-Json" }
}
elseif ($Action -eq "Update") {
    if ($UpdateProjectManifests) { $arguments += "-UpdateProjectManifests" }
    # List paths are resolved against the caller's current folder.
    if ($ProjectListPath) {
        $arguments += "-ProjectListPath", $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($ProjectListPath)
    }
    if ($StayingProjectListPath) {
        $arguments += "-StayingProjectListPath", $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($StayingProjectListPath)
    }
    if ($ExpectedCoreCommit) { $arguments += "-ExpectedCoreCommit", $ExpectedCoreCommit }
    if ($AllowPendingCoreBackup) { $arguments += "-AllowPendingCoreBackup" }
}
elseif ($Action -eq "Repair") {
    if ($Json) { $arguments += "-Json" }
}

& powershell @arguments
if ($LASTEXITCODE -ne 0) {
    throw "Workspace $Action action failed with exit code $LASTEXITCODE"
}

# The updater has no gate of its own: run the one the Update root wrapper runs.
if ($Action -eq "Update" -and $RunGate) {
    $gatePath = Join-Path $workspaceResolved "Run-CVF-NewProject-Enforcement.ps1"
    if (-not (Test-Path -LiteralPath $gatePath -PathType Leaf)) {
        throw "Workspace enforcement wrapper not found: $gatePath"
    }
    & powershell -NoProfile -ExecutionPolicy Bypass -File $gatePath
    exit $LASTEXITCODE
}
