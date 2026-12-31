param(
    [Parameter(Mandatory = $true)]
    [string]$ProjectPath,

    [switch]$CheckLiveReadiness,

    [switch]$AllowOfflinePinnedCore
)

$ErrorActionPreference = "SilentlyContinue"
$expectedPublicRemote = "https://github.com/Blackbird081/Controlled-Vibe-Framework-CVF.git"
$requiredPublicCoreFiles = @(
    "AGENTS.md",
    "AGENT_HANDOFF.md",
    "docs\reference\CVF_WORKSPACE_RULES.md",
    "governance\toolkit\05_OPERATION\CVF_DOWNSTREAM_AGENTS_TEMPLATE.md",
    "scripts\check_cvf_workspace_agent_enforcement.ps1",
    "scripts\check_cvf_workspace_new_project_enforcement.ps1",
    "scripts\ingest_cvf_downstream_knowledge.ps1",
    "scripts\initialize_cvf_project_clone.ps1",
    "scripts\initialize_cvf_repository_clone.ps1",
    "scripts\new-cvf-workspace.ps1",
    "scripts\update_cvf_workspace_public_core.ps1",
    "scripts\write_cvf_workspace_web_evidence_bridge.ps1",
    "scripts\lib\downstream_catalog\CvfDownstreamCatalogLib.ps1",
    "scripts\lib\downstream_catalog\CvfDownstreamBootstrapContent.ps1",
    "scripts\lib\downstream_catalog\CvfWorkspaceDoctorLiveReadiness.ps1",
    "scripts\lib\downstream_catalog\manage_cvf_downstream_catalog.ps1",
    "scripts\lib\downstream_catalog\schemas\ARTIFACT_REGISTRY.schema.json",
    "scripts\lib\downstream_catalog\schemas\MODULE_REGISTRY.schema.json",
    "governance\toolkit\05_OPERATION\downstream_catalog\CVF_DOWNSTREAM_CATALOG_GUARD.md"
)

function Resolve-ProjectBoundPath {
    param(
        [string]$ProjectRoot,
        [string]$RelativePath,
        [string]$AbsolutePath
    )
    if (-not [string]::IsNullOrWhiteSpace($RelativePath)) {
        return [System.IO.Path]::GetFullPath((Join-Path $ProjectRoot $RelativePath))
    }
    if (-not [string]::IsNullOrWhiteSpace($AbsolutePath)) {
        return [System.IO.Path]::GetFullPath($AbsolutePath)
    }
    return $null
}

$projectResolved = [System.IO.Path]::GetFullPath($ProjectPath)
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$cvfCoreCandidate = Split-Path -Parent $scriptDir

$results = [System.Collections.ArrayList]::new()
$failCount = 0
$warnCount = 0

function Add-Check {
    param([string]$Name, [bool]$Passed, [string]$Detail = "")
    $status = if ($Passed) { "PASS" } else { "FAIL" }
    if (-not $Passed) { $script:failCount++ }
    $null = $script:results.Add([PSCustomObject]@{
        Check  = $Name
        Status = $status
        Detail = $Detail
    })
}

function Add-Warn {
    param([string]$Name, [string]$Detail = "")
    $script:warnCount++
    $null = $script:results.Add([PSCustomObject]@{
        Check  = $Name
        Status = "WARN"
        Detail = $Detail
    })
}

. (Join-Path $PSScriptRoot "lib\downstream_catalog\CvfWorkspaceDoctorLiveReadiness.ps1")
. (Join-Path $PSScriptRoot "lib\downstream_governance\CvfDownstreamGateProfile.ps1")
$requiredPublicCoreFiles = $requiredPublicCoreFiles + $Script:CvfGateProfileCoreFiles

Write-Host ""
Write-Host "CVF Workspace Agent Enforcement Doctor" -ForegroundColor Cyan
Write-Host "Activation verifies project-authorized source and installed bundle. CORE_ONLY opens no pack; permitted supplemental mode verifies delivered bytes. Local reviews evidence semantics." -ForegroundColor Yellow
Write-Host "=======================================" -ForegroundColor Cyan
Write-Host "Project: $projectResolved"
Write-Host ""

# Check 1: Project exists
$projectExists = Test-Path $projectResolved -PathType Container
Add-Check "Project folder exists" $projectExists $projectResolved

if (-not $projectExists) {
    Write-Host "[FATAL] Project folder not found: $projectResolved" -ForegroundColor Red
    exit 1
}

# Check 2: Project is NOT inside CVF core
$insideCore = $projectResolved.StartsWith($cvfCoreCandidate, [System.StringComparison]::OrdinalIgnoreCase) -and
              ($projectResolved.Length -gt $cvfCoreCandidate.Length)

# Also detect if project path contains well-known CVF core markers
$coreMarkers = @("Controlled-Vibe-Framework-CVF", ".Controlled-Vibe-Framework-CVF")
$pathContainsCore = $false
foreach ($marker in $coreMarkers) {
    if ($projectResolved -like "*\$marker\*") {
        $pathContainsCore = $true
        break
    }
}
$isolationOk = -not $insideCore -and -not $pathContainsCore
$isolationDetail = if (-not $isolationOk) { "Project path appears to be inside CVF core - workspace isolation violated" } else { "OK" }
Add-Check "Project isolated from CVF core" $isolationOk $isolationDetail

# Check 3: .cvf/manifest.json exists
$manifestPath = Join-Path $projectResolved ".cvf\manifest.json"
$manifestExists = Test-Path $manifestPath -PathType Leaf
Add-Check ".cvf/manifest.json exists" $manifestExists $manifestPath

# Check 4: .cvf/manifest.json is valid JSON with required fields
$manifestValid = $false
$manifestObj = $null
if ($manifestExists) {
    try {
        $manifestContent = Get-Content $manifestPath -Raw -Encoding utf8
        $manifestObj = $manifestContent | ConvertFrom-Json
        $portableManifest = ($manifestObj.PSObject.Properties.Name -contains "cvfCoreRelativePath")
        $requiredFields = if ($portableManifest) {
            @("schemaVersion", "cvfCoreRepository", "cvfCoreCommit", "cvfCoreRelativePath",
              "workspaceRulesRelativePath", "phaseModel", "liveGovernanceEvidenceRequired",
              "mockAllowedOnlyForUi", "requiredDocs", "bootstrapDate", "enforcementVersion")
        }
        else {
            @("cvfCorePath","cvfCoreCommit","workspaceRoot","projectPath","phaseModel",
              "liveGovernanceEvidenceRequired","mockAllowedOnlyForUi","requiredDocs",
              "bootstrapDate","enforcementVersion")
        }
        $missing = $requiredFields | Where-Object { -not ($manifestObj.PSObject.Properties.Name -contains $_) }
        $absolutePortableFields = @()
        if ($portableManifest) {
            foreach ($field in @("cvfCoreRelativePath", "workspaceRulesRelativePath")) {
                if ([System.IO.Path]::IsPathRooted([string]$manifestObj.$field)) {
                    $absolutePortableFields += $field
                }
            }
        }
        $manifestValid = ($missing.Count -eq 0) -and ($absolutePortableFields.Count -eq 0)
        $manifestDetail = if ($manifestValid) {
            if ($portableManifest) { "Portable schema fields present; tracked paths are relative" } else { "Legacy schema fields present" }
        }
        elseif ($missing.Count -gt 0) { "Missing fields: $($missing -join ', ')" }
        else { "Portable path fields must be relative: $($absolutePortableFields -join ', ')" }
    }
    catch {
        $manifestDetail = "JSON parse error: $_"
    }
    Add-Check ".cvf/manifest.json is valid" $manifestValid $manifestDetail
}

# Check 5: .cvf/policy.json exists
$policyPath = Join-Path $projectResolved ".cvf\policy.json"
$policyExists = Test-Path $policyPath -PathType Leaf
Add-Check ".cvf/policy.json exists" $policyExists $policyPath

# Check 6: live governance evidence policy is enabled
$liveEvidenceEnabled = $false
if ($policyExists) {
    try {
        $policyContent = Get-Content $policyPath -Raw -Encoding utf8
        $policyObj = $policyContent | ConvertFrom-Json
        $liveEvidenceEnabled = ($policyObj.liveGovernanceEvidenceRequired -eq $true)
    }
    catch {
        # parse error - already counted as FAIL via policyExists path
    }
    $liveEvidenceDetail = if ($liveEvidenceEnabled) { "liveGovernanceEvidenceRequired = true" } else { "liveGovernanceEvidenceRequired is not true in policy.json" }
    Add-Check "Live governance evidence mandatory" $liveEvidenceEnabled $liveEvidenceDetail
}

# Check 7: downstream AGENTS.md exists
$agentsPath = Join-Path $projectResolved "AGENTS.md"
$agentsExists = Test-Path $agentsPath -PathType Leaf
Add-Check "AGENTS.md exists" $agentsExists $agentsPath

# Check 8: Bootstrap log exists
$docsDir = Join-Path $projectResolved "docs"
$bootstrapLogs = @(Get-ChildItem -Path $docsDir -Filter "CVF_BOOTSTRAP_LOG_*.md" -ErrorAction SilentlyContinue)
$bootstrapLogExists = ($bootstrapLogs.Count -gt 0)
$bootstrapLogDetail = if ($bootstrapLogExists) { $bootstrapLogs[0].FullName } else { "No CVF_BOOTSTRAP_LOG_*.md found in $docsDir" }
Add-Check "Bootstrap log exists" $bootstrapLogExists $bootstrapLogDetail

if ($bootstrapLogExists -and (Test-Path -LiteralPath (Join-Path $projectResolved ".git") -PathType Container)) {
    $bootstrapLogRelative = "docs/" + $bootstrapLogs[0].Name
    $ignoreOutput = git -C $projectResolved check-ignore -v $bootstrapLogRelative 2>$null
    $ignoreDetail = ($ignoreOutput | Out-String).Trim()
    $lastIgnoreRule = @($ignoreOutput | Where-Object { -not [string]::IsNullOrWhiteSpace($_) } | Select-Object -Last 1)
    $isUnignoredByNegation = ($lastIgnoreRule.Count -gt 0 -and $lastIgnoreRule[0] -match '^[^:]+:\d+:!')
    if ($LASTEXITCODE -eq 0 -and -not [string]::IsNullOrWhiteSpace($ignoreDetail) -and -not $isUnignoredByNegation) {
        Add-Warn "Bootstrap log is visible to git" "IGNORED_BY_PROJECT_GITIGNORE: $bootstrapLogRelative -> $ignoreDetail"
    }
}

# Check 9: CVF core path is reachable
$cvfCorePath = $null
$localBindingPath = Join-Path $projectResolved ".cvf\local-binding.json"
$localBinding = $null
if (Test-Path -LiteralPath $localBindingPath -PathType Leaf) {
    try {
        $localBinding = Get-Content -LiteralPath $localBindingPath -Raw -Encoding utf8 | ConvertFrom-Json
    }
    catch {
        Add-Check "Local CVF binding is valid" $false "JSON parse error: $_"
    }
}
if ($null -ne $manifestObj) {
    $boundCorePath = if ($null -ne $localBinding) { [string]$localBinding.cvfCorePath } else { "" }
    $cvfCorePath = Resolve-ProjectBoundPath -ProjectRoot $projectResolved `
        -RelativePath ([string]$manifestObj.cvfCoreRelativePath) `
        -AbsolutePath $(if ($boundCorePath) { $boundCorePath } else { [string]$manifestObj.cvfCorePath })
}
$coreReachable = $false
if ($cvfCorePath) {
    $coreReachable = (Test-Path $cvfCorePath -PathType Container)
    Add-Check "CVF core path reachable" $coreReachable $cvfCorePath
}
else {
    Add-Check "CVF core path reachable" $false "No portable relative path or local/legacy binding found"
}

# Check 10: Workspace rules file exists at workspace root
$workspaceRulesPath = $null
if ($null -ne $localBinding -and $localBinding.workspaceRulesPath) {
    $workspaceRulesPath = $localBinding.workspaceRulesPath
}
elseif ($null -ne $manifestObj -and $manifestObj.workspaceRulesRelativePath) {
    $workspaceRulesPath = Resolve-ProjectBoundPath -ProjectRoot $projectResolved -RelativePath ([string]$manifestObj.workspaceRulesRelativePath) -AbsolutePath ""
}
elseif ($null -ne $manifestObj -and $manifestObj.workspaceRulesPath) {
    $workspaceRulesPath = $manifestObj.workspaceRulesPath
}
elseif ($null -ne $manifestObj -and $manifestObj.workspaceRoot) {
    $workspaceRulesPath = Join-Path $manifestObj.workspaceRoot "WORKSPACE_RULES.md"
}

$workspaceRulesExists = $false
if ($workspaceRulesPath) {
    $workspaceRulesExists = Test-Path $workspaceRulesPath -PathType Leaf
    Add-Check "Workspace rules file exists" $workspaceRulesExists $workspaceRulesPath
}
else {
    Add-Check "Workspace rules file exists" $false "workspaceRulesRelativePath/local binding not found"
}

# Check 11: CVF core remote is the public CVF repository
if ($coreReachable) {
    $actualRemote = (git -C $cvfCorePath remote get-url origin 2>$null | Out-String).Trim()
    $manifestRemote = if ($null -ne $manifestObj -and $manifestObj.cvfCoreRepository) { [string]$manifestObj.cvfCoreRepository } else { $expectedPublicRemote }
    $remoteMatches = ($actualRemote -eq $manifestRemote)
    $remoteDetail = if ($remoteMatches) { $actualRemote } else { "Expected: $manifestRemote / Actual: $actualRemote" }
    Add-Check "CVF core origin is public remote" $remoteMatches $remoteDetail
}

# Check 12: Public workspace kit is present in the hidden core
if ($coreReachable) {
    $missingCoreFiles = @($requiredPublicCoreFiles | Where-Object {
        -not (Test-Path -LiteralPath (Join-Path $cvfCorePath $_) -PathType Leaf)
    })
    $kitPresent = ($missingCoreFiles.Count -eq 0)
    $kitDetail = if ($kitPresent) { "All $($requiredPublicCoreFiles.Count) public workspace-kit files present" } else { "Missing: $($missingCoreFiles -join ', ')" }
    Add-Check "Public workspace kit is complete" $kitPresent $kitDetail
}

# Check 13: Hidden public core belongs to the history of origin/main
if ($coreReachable) {
    # Leave no FETCH_HEAD in the shared Core: agents must report files created outside the
    # project to the owner, and this one means nothing to them. Exit 129: Git older than 2.29.
    git -C $cvfCorePath fetch --no-write-fetch-head origin main --quiet 2>$null
    if ($LASTEXITCODE -eq 129) { git -C $cvfCorePath fetch origin main --quiet 2>$null }
    $fetchPassed = ($LASTEXITCODE -eq 0)
    if ($fetchPassed) {
        $localHead = (git -C $cvfCorePath rev-parse HEAD 2>$null | Out-String).Trim()
        $remoteHead = (git -C $cvfCorePath rev-parse origin/main 2>$null | Out-String).Trim()
        $fresh = (-not [string]::IsNullOrWhiteSpace($localHead)) -and ($localHead -eq $remoteHead)
        if ($fresh) {
            Add-Check "CVF public core matches origin/main" $true "Commit: $($localHead.Substring(0, 8))"
        }
        else {
            git -C $cvfCorePath merge-base --is-ancestor $localHead $remoteHead 2>$null
            $notice = "Local: $localHead / origin/main: $remoteHead. Report to the project owner. Do not update the shared Core or repin automatically."
            if ($LASTEXITCODE -eq 0) {
                Add-Warn "CVF public core matches origin/main" "BEHIND_PUBLIC_REMOTE. $notice Continue authorized work on the clean project pin when required checks pass."
            }
            else {
                Add-Check "CVF public core matches origin/main" $false "DIVERGED_OR_UNRELATED_HISTORY. $notice Stop dependent work."
            }
        }
    }
    elseif ($AllowOfflinePinnedCore) {
        Add-Warn "CVF public core matches origin/main" "REMOTE_FRESHNESS_UNVERIFIED: origin/main fetch failed; offline pinned-core override used."
    }
    else {
        Add-Check "CVF public core matches origin/main" $false "REMOTE_FRESHNESS_UNVERIFIED: origin/main fetch failed. Re-run with network access or use -AllowOfflinePinnedCore for an explicit bounded offline override."
    }

    $corePending = (git -C $cvfCorePath status --porcelain 2>$null | Out-String).Trim()
    if ([string]::IsNullOrWhiteSpace($corePending)) {
        Add-Check "CVF public core worktree clean" $true "No pending core overlay"
    }
    else {
        Add-Warn "CVF public core worktree clean" "Pending public-core overlay exists. Review and publish or remove it before claiming a clean public-core state."
    }
}

# Check 14: CVF core commit matches manifest
if ($coreReachable -and $manifestObj.cvfCoreCommit) {
    $ErrorActionPreference = "SilentlyContinue"
    $actualCommit = (git -C $cvfCorePath rev-parse HEAD 2>$null | Out-String).Trim()
    $ErrorActionPreference = "SilentlyContinue"
    $commitMatch = $actualCommit.StartsWith([string]$manifestObj.cvfCoreCommit, [System.StringComparison]::OrdinalIgnoreCase)
    $commitDetail = if ($commitMatch) { "Commit: $actualCommit" } else { "Manifest: $($manifestObj.cvfCoreCommit) / Actual: $actualCommit (warn only - core may have updated)" }
    Add-Check "CVF core commit matches manifest" $commitMatch $commitDetail
    if (-not $commitMatch) {
        # Commit mismatch is a warning, not a hard failure - decrement failCount
        $failCount--
    }
}

# Check 15: Required docs in manifest exist
if ($null -ne $manifestObj -and $manifestObj.requiredDocs) {
    $allDocsPresent = $true
    $missingDocs = @()
    foreach ($doc in $manifestObj.requiredDocs) {
        $docPath = Join-Path $projectResolved $doc
        if (-not (Test-Path $docPath)) {
            $allDocsPresent = $false
            $missingDocs += $doc
        }
    }
    $docsDetail = if ($allDocsPresent) { "All $($manifestObj.requiredDocs.Count) required docs present" } else { "Missing: $($missingDocs -join ', ')" }
    Add-Check "Required docs referenced by manifest exist" $allDocsPresent $docsDetail
}

# Check 16 (optional/warn): if knowledgePath is declared in manifest, folder should exist
if ($null -ne $manifestObj -and $manifestObj.knowledgePath) {
    $knowledgeFolderPath = Join-Path $projectResolved $manifestObj.knowledgePath.TrimEnd('/')
    $knowledgeFolderExists = Test-Path $knowledgeFolderPath -PathType Container
    $knowledgeDetail = if ($knowledgeFolderExists) { "OK: $knowledgeFolderPath" } else { "Folder not found: $knowledgeFolderPath (run new-cvf-workspace.ps1 or create manually)" }
    if (-not $knowledgeFolderExists) {
        Write-Host "[WARN] Knowledge folder declared but missing: $knowledgeFolderPath" -ForegroundColor Yellow
    }
    # warn only — do not increment failCount
    $null = $script:results.Add([PSCustomObject]@{
        Check  = "knowledge/ folder present (optional)"
        Status = if ($knowledgeFolderExists) { "PASS" } else { "WARN" }
        Detail = $knowledgeDetail
    })
}

# Check 17: canonical seven-step phase model is present and ordered.
if ($null -ne $manifestObj -and $manifestObj.phaseModel) {
    $expectedPhaseModel = @("INTAKE", "DESIGN", "SPEC", "WORK_ORDER", "BUILD", "REVIEW", "FREEZE")
    $actualPhaseModel = @($manifestObj.phaseModel)
    $phaseModelMatches = (($actualPhaseModel -join "|") -eq ($expectedPhaseModel -join "|"))
    Add-Check "Seven-step phase model is canonical" $phaseModelMatches ($actualPhaseModel -join " -> ")
}

# Check 18: project continuity and discovery surfaces exist.
$governanceFrontDoors = @(
    "CVF_SESSION_MEMORY.md",
    "CVF_SESSION\ACTIVE_SESSION_STATE.json",
    "IMPLEMENTATION_STATUS.json",
    "docs\INDEX.md",
    "docs\catalog\MODULE_REGISTRY.json",
    "docs\catalog\MODULE_CATALOG.md"
)
$missingFrontDoors = @($governanceFrontDoors | Where-Object {
    -not (Test-Path -LiteralPath (Join-Path $projectResolved $_) -PathType Leaf)
})
Add-Check "Project continuity and catalog front doors exist" ($missingFrontDoors.Count -eq 0) $(if ($missingFrontDoors.Count -eq 0) { "All required front doors present" } else { "Missing: $($missingFrontDoors -join ', ')" })

# Check 19: active state is valid and points to an existing handoff.
$activeStatePath = Join-Path $projectResolved "CVF_SESSION\ACTIVE_SESSION_STATE.json"
$activeStateValid = $false
$activeHandoffDetail = "Active state unavailable"
if (Test-Path -LiteralPath $activeStatePath -PathType Leaf) {
    try {
        $projectState = Get-Content -LiteralPath $activeStatePath -Raw -Encoding utf8 | ConvertFrom-Json
        $stateFields = @("currentMode", "activePhase", "phaseModel", "activeHandoff", "nextAllowedMove", "activeRole", "roleRoute")
        $missingStateFields = @($stateFields | Where-Object { -not ($projectState.PSObject.Properties.Name -contains $_) })
        $handoffPath = if ($projectState.activeHandoff) { Join-Path $projectResolved $projectState.activeHandoff } else { "" }
        $handoffExists = (-not [string]::IsNullOrWhiteSpace($handoffPath)) -and (Test-Path -LiteralPath $handoffPath -PathType Leaf)
        $activeStateValid = ($missingStateFields.Count -eq 0) -and $handoffExists
        $activeHandoffDetail = if ($activeStateValid) { $projectState.activeHandoff } else { "Missing fields: $($missingStateFields -join ', '); handoff exists: $handoffExists" }
    }
    catch {
        $activeHandoffDetail = "JSON parse or pointer error: $_"
    }
}
Add-Check "Active session state resolves its handoff" $activeStateValid $activeHandoffDetail

# Check 20: machine-readable implementation and catalog files parse as JSON.
$jsonTruthFiles = @("IMPLEMENTATION_STATUS.json", "docs\catalog\MODULE_REGISTRY.json")
$invalidTruthFiles = @()
foreach ($relativeJson in $jsonTruthFiles) {
    try {
        $null = Get-Content -LiteralPath (Join-Path $projectResolved $relativeJson) -Raw -Encoding utf8 | ConvertFrom-Json
    }
    catch {
        $invalidTruthFiles += $relativeJson
    }
}
Add-Check "Implementation status and module registry are valid JSON" ($invalidTruthFiles.Count -eq 0) $(if ($invalidTruthFiles.Count -eq 0) { "Both JSON truth surfaces parse" } else { "Invalid: $($invalidTruthFiles -join ', ')" })

# Check 21: downstream agent contract is provider-neutral and role-aware.
$agentsContractValid = $false
if (Test-Path -LiteralPath $agentsPath -PathType Leaf) {
    $agentsText = Get-Content -LiteralPath $agentsPath -Raw -Encoding utf8
    $requiredRoleTokens = @("ORCHESTRATOR", "SPEC_AUTHOR", "WORK_ORDER_AUTHOR", "IMPLEMENTATION_WORKER", "REVIEWER", "CLOSER", "SESSION_SYNC_STEWARD")
    $missingRoleTokens = @($requiredRoleTokens | Where-Object { $agentsText -notmatch [regex]::Escape($_) })
    $agentsContractValid = ($missingRoleTokens.Count -eq 0) -and ($agentsText -match "INTAKE -> DESIGN -> SPEC -> WORK_ORDER -> BUILD -> REVIEW -> FREEZE")
    $agentsContractDetail = if ($agentsContractValid) { "Seven-step chain and provider-neutral roles present" } else { "Missing role tokens: $($missingRoleTokens -join ', ')" }
    Add-Check "AGENTS contract defines roles and seven steps" $agentsContractValid $agentsContractDetail
}

# Portable manifests may pin only commits that are reachable from public origin/main.
if ($coreReachable -and $manifestObj.cvfCoreCommit) {
    git -C $cvfCorePath merge-base --is-ancestor $manifestObj.cvfCoreCommit origin/main 2>$null
    $pinReachable = ($LASTEXITCODE -eq 0)
    Add-Check "Pinned CVF core commit is public-remote reachable" $pinReachable $(if ($pinReachable) { [string]$manifestObj.cvfCoreCommit } else { "BLOCKED_CORE_COMMIT_NOT_REMOTE_REACHABLE: $($manifestObj.cvfCoreCommit)" })
}

# Check 22: startup and tranche transitions require fresh continuity reads.
$continuityRehydrationValid = $false
$continuityRehydrationDetail = "AGENTS.md unavailable"
if (Test-Path -LiteralPath $agentsPath -PathType Leaf) {
    if (-not $agentsText) {
        $agentsText = Get-Content -LiteralPath $agentsPath -Raw -Encoding utf8
    }
    $rehydrationTokens = @(
        "Mandatory Continuity Rehydration",
        "new or resumed chat/session",
        "new tranche or work order",
        "Do not rely on chat history",
        "BLOCKED_CONTINUITY_DRIFT"
    )
    $missingRehydrationTokens = @($rehydrationTokens | Where-Object {
        $agentsText -notmatch [regex]::Escape($_)
    })
    $continuityRehydrationValid = ($missingRehydrationTokens.Count -eq 0)
    $continuityRehydrationDetail = if ($continuityRehydrationValid) {
        "Session/tranche continuity rehydration contract present"
    }
    else {
        "Missing contract tokens: $($missingRehydrationTokens -join ', ')"
    }
}
Add-Check "Session and tranche continuity rehydration required" $continuityRehydrationValid $continuityRehydrationDetail

# Check 23: governed downstream catalog. BSL-R3: a project is "governed" if
# ITS MANIFEST carries the catalogKitVersion marker OR ANY governed-catalog
# surface exists on disk. A governed project must be COMPLETE - a partially
# deleted/damaged kit is a blocking FAIL, never a silent fallback to legacy
# compatibility. Only a project with NO governed marker and NO governed
# surface at all gets the bounded legacy-compatibility warning below.
$catalogManagerPath = Join-Path $projectResolved "scripts\manage_cvf_downstream_catalog.ps1"
$governedCatalogSurfaces = @(
    "scripts\manage_cvf_downstream_catalog.ps1",
    "scripts\lib\downstream_catalog\CvfDownstreamCatalogLib.ps1",
    "docs\catalog\ARTIFACT_REGISTRY.json",
    "docs\catalog\schemas\ARTIFACT_REGISTRY.schema.json",
    "docs\catalog\schemas\MODULE_REGISTRY.schema.json"
)
$manifestHasCatalogMarker = ($null -ne $manifestObj) -and ($manifestObj.PSObject.Properties.Name -contains "catalogKitVersion")
$presentGovernedSurfaces = @($governedCatalogSurfaces | Where-Object { Test-Path -LiteralPath (Join-Path $projectResolved $_) -PathType Leaf })
$anyGovernedSignal = $manifestHasCatalogMarker -or ($presentGovernedSurfaces.Count -gt 0)

if ($anyGovernedSignal) {
    $missingGovernedSurfaces = @($governedCatalogSurfaces | Where-Object { -not (Test-Path -LiteralPath (Join-Path $projectResolved $_) -PathType Leaf) })
    if ($missingGovernedSurfaces.Count -gt 0) {
        Add-Check "Governed downstream catalog kit is complete" $false "DAMAGED_GOVERNED_KIT: a governed marker or surface is present but the kit is incomplete. Missing: $($missingGovernedSurfaces -join ', ')"
    }
    else {
        $catalogOutput = & powershell -ExecutionPolicy Bypass -File $catalogManagerPath -Check -ProjectPath $projectResolved 2>&1
        $catalogOk = ($LASTEXITCODE -eq 0)
        $catalogDetail = if ($catalogOk) { "manage_cvf_downstream_catalog.ps1 -Check passed" } else { ($catalogOutput | Out-String).Trim() }
        Add-Check "Governed downstream catalog validates (--check)" $catalogOk $catalogDetail
        # The project runs its own copy of the kit, and a bootstrap rerun never replaces it.
        $kitPattern = 'CvfCatalogKitVersion\s*=\s*"(\d+\.\d+)"'
        $kitLibrary = "lib\downstream_catalog\CvfDownstreamCatalogLib.ps1"
        $projectKitPath = Join-Path $projectResolved "scripts\$kitLibrary"
        $coreKitPath = Join-Path $PSScriptRoot $kitLibrary
        $projectKit = if (Test-Path -LiteralPath $projectKitPath) { [regex]::Match((Get-Content -LiteralPath $projectKitPath -Raw), $kitPattern).Groups[1].Value } else { "" }
        $coreKit = if (Test-Path -LiteralPath $coreKitPath) { [regex]::Match((Get-Content -LiteralPath $coreKitPath -Raw), $kitPattern).Groups[1].Value } else { "" }
        if ($projectKit -and $coreKit -and ([version]$projectKit -lt [version]$coreKit)) {
            Add-Warn "Governed downstream catalog kit is older than Core" "CATALOG_KIT_OUTDATED: project kit $projectKit, Core kit $coreKit. Upgrade steps: governance/toolkit/05_OPERATION/downstream_catalog/CVF_DOWNSTREAM_CATALOG_GUARD.md in CVF Core."
        }
    }
}
else {
    Add-Warn "Governed downstream catalog kit not present" "LEGACY_PROJECT: no governed-catalog manifest marker or surface found (manifest, manager, registry, or schemas); skipping governed catalog check for bounded legacy compatibility."
}

# Check 24 (DGIP): inherited downstream gate profile. A governed project must carry the
# identity-pinned profile; the trusted Core runner re-verifies it and runs the bootstrap-phase
# controls. A legacy project gets an explicit migration gap, never an implied pass.
$gateDoctor = Get-CvfGateProfileDoctorChecks -ProjectPath $projectResolved -CorePath $cvfCoreCandidate -ManifestObj $manifestObj
foreach ($gateCheck in $gateDoctor.Checks) {
    if ($gateCheck.Kind -eq "WARN") { Add-Warn $gateCheck.Name $gateCheck.Detail }
    else { Add-Check $gateCheck.Name $gateCheck.Passed $gateCheck.Detail }
}

$codeGraphDoctor = Join-Path $PSScriptRoot "lib\codegraph\cvf_codegraph.py"
if ((Test-Path -LiteralPath $codeGraphDoctor -PathType Leaf) -and (Get-Command python -ErrorAction SilentlyContinue)) {
    $codeGraphPreviousEncoding = [Console]::OutputEncoding
    try {
        [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
        $codeGraphHint = & python -B -X utf8 $codeGraphDoctor workspace-suggest --project $projectResolved 2>$null
        if ($LASTEXITCODE -eq 0 -and $codeGraphHint) {
            $codeGraphHint | ForEach-Object { Write-Host $_ -ForegroundColor Cyan }
        }
    }
    finally {
        [Console]::OutputEncoding = $codeGraphPreviousEncoding
    }
}

# Print results table
Write-Host ""
Write-Host ("  {0,-50} {1}" -f "Check", "Status") -ForegroundColor White
Write-Host ("  {0,-50} {1}" -f ("-" * 50), ("-" * 6)) -ForegroundColor DarkGray

foreach ($r in $results) {
    $color = switch ($r.Status) { "PASS" { "Green" } "WARN" { "Yellow" } default { "Red" } }
    $symbol = switch ($r.Status) { "PASS" { "[PASS]" } "WARN" { "[WARN]" } default { "[FAIL]" } }
    Write-Host ("  {0,-50} " -f $r.Check) -NoNewline
    Write-Host $symbol -ForegroundColor $color
    if ($r.Detail -and $r.Status -ne "PASS") {
        Write-Host ("         -> $($r.Detail)") -ForegroundColor DarkYellow
    }
}

Write-Host ""

if ($CheckLiveReadiness) {
    $readiness = Get-LiveReadiness -CorePath $cvfCorePath
    Write-Host "CVF Live Governance Readiness (optional, secret-free)" -ForegroundColor Cyan
    Write-Host "====================================================" -ForegroundColor Cyan
    Write-Host ("  live_key_available: {0}" -f ($readiness.LiveKeyAvailable.ToString().ToLowerInvariant()))
    Write-Host ("  provider_lane:      {0}" -f $readiness.ProviderLane)
    Write-Host ("  key_name:           {0}" -f $readiness.KeyName)
    Write-Host ("  source:             {0}" -f $readiness.Source)
    if ($readiness.Path) {
        Write-Host ("  source_path:        {0}" -f $readiness.Path)
    }
    Write-Host "  raw_key_value:      NOT PRINTED"
    Write-Host "  release_gate:       python scripts/run_cvf_release_gate_bundle.py --json"
    if (-not $readiness.LiveKeyAvailable) {
        Write-Host "  note: Missing live key does not fail workspace enforcement doctor." -ForegroundColor Yellow
    }
    Write-Host ""
}

Write-Host "  $($gateDoctor.Summary)"
$totalChecks = $results.Count
$passCount = $totalChecks - $failCount - $warnCount

if ($gateDoctor.InitialAssessmentRequired -eq $true -and $failCount -eq 1) {
    Write-Host "  RESULT: INSTALLED_ASSESSMENT_REQUIRED" -ForegroundColor Yellow
    Write-Host "  Installation checks completed; ACT remains FAIL and dependent dispatch is blocked." -ForegroundColor Yellow
    Write-Host "  Next: admit a bounded action, collect actual invocation evidence, obtain independent review and bind its activation receipt. No receipt or approval was generated." -ForegroundColor Yellow
    exit 2
}
elseif ($failCount -eq 0) {
    if ($warnCount -eq 0) {
        Write-Host "  RESULT: PASS ($passCount/$totalChecks checks passed)" -ForegroundColor Green
        Write-Host "  Scope: the listed doctor checks only. Not a claim of hosted CI, real adoption or runtime AI enforcement." -ForegroundColor Green
    }
    else {
        Write-Host "  RESULT: PASS WITH NOTE ($passCount passed, $warnCount warning(s))" -ForegroundColor Yellow
        Write-Host "  Scope: the listed doctor checks only, with the bounded note above. Not a claim of hosted CI, real adoption or runtime AI enforcement." -ForegroundColor Yellow
    }
    exit 0
}
else {
    Write-Host "  RESULT: FAIL ($passCount/$totalChecks checks passed, $failCount failed)" -ForegroundColor Red
    Write-Host "  Fix the failures above, then re-run this doctor." -ForegroundColor Red
    exit 1
}
