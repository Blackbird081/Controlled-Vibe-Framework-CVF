# CVF v1.3 — Implementation Toolkit

**Tagline:** *From specification to execution — CVF becomes actionable.*

## Overview

CVF v1.3 bridges the gap between v1.2's governance specifications and practical implementation.
This toolkit provides everything needed to **validate, register, and execute** capabilities
while maintaining CVF's governance-first principles.

---

## What's New in v1.3

| Component | Description | Status |
|-----------|-------------|:------:|
| **Python SDK** | Programmatic access to Skill Registry & Contracts | ✅ |
| **TypeScript SDK** | Same features for Node.js/JavaScript | ✅ NEW |
| **CLI Tool** | `cvf-validate` for contract validation | ✅ |
| **Agent Adapters** | Claude, GPT, Generic LLM adapters | ✅ |
| **CI/CD Templates** | GitHub Actions, pre-commit hooks | ✅ |
| **VS Code Extension** | Syntax highlighting, validation, snippets | ✅ |
| **Dashboard** | Web UI for capability lifecycle monitoring | ✅ |
| **Community Registry** | Central repository for sharing contracts | ✅ |
| **End-to-End Examples** | Complete lifecycle demonstrations | ✅ |

---

## Installation

### Python SDK

```bash
# Run from the toolkit directory or copy sdk/ into your project first.
python -m pip install PyYAML

# Optional OpenAI adapter
python -m pip install "openai>=1.57.2"
python -c "from sdk import OpenAIAdapter; print(OpenAIAdapter().model)"
```

For Claude, install PyYAML as above and use the following commands from
the same directory. The OpenAI package is optional.

```bash
python -m pip install "anthropic>=1.17.0"
python -c "from sdk import ClaudeAdapter; print(ClaudeAdapter().model)"
```

Both model checks run locally without a key. Each provider package supplies
its own HTTP client. Pass the matching API key to the adapter only for an
authorized run. An explicit model selection is preserved on failure.

| Adapter | Default model | Example override | Completion limit |
|---|---|---|---|
| OpenAI | `gpt-6.1-terra` | `OpenAIAdapter(model="gpt-6.2-sol")` | `max_completion_tokens=4096` |
| Claude | `claude-haiku-5-5` | `ClaudeAdapter(model="claude-sonnet-5-6")` | `max_tokens=4096` |

Terra uses `reasoning_effort="none"`. For Claude, use
`ClaudeAdapter(api_key=key)` with an application-provided key. Keep keys out
of source files and logs.

### TypeScript SDK

```bash
cd typescript-sdk
npm install
npm run build

# Or in your project:
npm install @cvf/sdk
```

### CLI Tool

```bash
# Add to PATH or run directly
python cli/cvf_validate.py --help
```

---

## Quick Start

### 1. Validate a Skill Contract

```bash
python cli/cvf_validate.py validate path/to/contract.yaml
```

### 2. Use the SDK

Run from the toolkit directory. This local example models a completed
contract review. In a real project, record the actual review and approval
before activation. These steps grant no permission to spend API credits.

```python
from sdk import SkillRegistry, SkillContract

registry = SkillRegistry()
contract = SkillContract.from_yaml(
    "community-registry/contracts/development/code_review.contract.yaml"
)
capability = registry.register(contract)
capability.record_audit(auditor="demo-reviewer")
capability.approve(actor="demo-reviewer")
capability.activate(actor="demo-owner")
allowed, reason = registry.can_execute(
    contract.capability_id, archetype="Execution", phase="C"
)
print(allowed, reason)  # True OK
```

### 3. Use the OpenAI adapter

Continue in the same session with the sample contract above. Run this
block only after authorization for the provider call and its cost.

```python
from sdk import OpenAIAdapter

if allowed:
    result = OpenAIAdapter().execute(contract, inputs={"code": "def add(a, b): return a + b"})
    print(result.success, result.trace.error)
```

#### Python adapter connection settings

Leave the base URL variables unset for normal use. If set, each must match
the value below, with an optional trailing slash. A different value causes
`Provider destination denied` before the request is sent.

| Adapter | Environment variable | Allowed base URL | Only permitted POST path |
|---|---|---|---|
| `OpenAIAdapter` | `OPENAI_BASE_URL` | `https://api.openai.com/v1` | `/v1/chat/completions` |
| `ClaudeAdapter` | `ANTHROPIC_BASE_URL` | `https://api.anthropic.com` | `/v1/messages` |

Both [adapters](sdk/adapters/_provider_transport.py) require a nonblank
`api_key` or, when omitted, `OPENAI_API_KEY` or `ANTHROPIC_API_KEY` as
appropriate. They stop before client creation if the key is missing.
Unset `OPENAI_CUSTOM_HEADERS` and `ANTHROPIC_CUSTOM_HEADERS` for the
corresponding adapter. It rejects custom headers from the environment.

Both adapters refuse redirects and explicitly select direct connections
even with `HTTPS_PROXY` or `ALL_PROXY` set. They disable environment-based
HTTP configuration with `trust_env=False`. A network requiring a proxy or
a custom certificate bundle may report a connection error.
`health_check()` only checks whether the client can be constructed. It sends
no request and cannot confirm network access.

For a compatible server that needs no provider key, use
[`GenericAdapter`](sdk/adapters/generic_adapter.py) with an explicitly chosen
`base_url` and `api_type="openai_compatible"`. The caller is responsible for
the destination and the data sent to it.

### 4. TypeScript SDK Example (Registry + Audit)

```typescript
import { SkillRegistry, AuditTracer, validateContract } from '@cvf/sdk';

const registry = new SkillRegistry();
const contract = {
  capability_id: 'CODE_REVIEW_v1',
  domain: 'development',
  description: 'Review code for issues',
  risk_level: 'R1',
  version: '1.0',
  governance: { allowed_archetypes: ['Execution'], allowed_phases: ['C'], required_status: 'ACTIVE' },
  input_spec: [{ name: 'code', type: 'string', required: true }],
  output_spec: [{ name: 'issues', type: 'array' }],
  execution: { side_effects: false, rollback_possible: true, idempotent: true },
  audit: { trace_level: 'Standard', required_fields: ['code'] },
};

const validation = validateContract(contract);
if (!validation.valid) throw new Error(validation.errors.join(', '));

registry.register(contract, 'dev-team');

const tracer = new AuditTracer();
tracer.log(contract, 'gpt_adapter', { code: 'print(1)' }, {
  success: true,
  outputs: { issues: [] },
  audit_id: 'a1',
  duration_ms: 120,
});

console.log(tracer.getStats());
```

---

## Directory Structure

```
CVF_v1.3_IMPLEMENTATION_TOOLKIT/
├── README.md                 ← You are here
├── sdk/                      # Python SDK
│   ├── __init__.py
│   ├── models/               # Data models
│   ├── registry/             # Skill Registry
│   ├── adapters/             # Agent adapters
│   └── audit/                # Audit logging
├── typescript-sdk/           # TypeScript SDK
│   ├── package.json
│   ├── src/                  # Source files
│   └── dist/                 # Built output
├── cli/                      # CLI tools
│   ├── cvf_validate.py       # Main CLI
│   ├── commands/             # CLI commands
│   └── schemas/              # JSON Schemas
├── ci_cd/                    # CI/CD templates
│   ├── github_actions/
│   └── pre_commit/
├── vscode-extension/         # VS Code Extension
│   ├── package.json
│   ├── syntaxes/             # Syntax highlighting
│   ├── snippets/             # Code snippets
│   └── src/                  # Extension source
├── dashboard/                # Web Dashboard
│   ├── index.html
│   ├── css/
│   └── js/
├── community-registry/       # Shared Contracts
│   ├── REGISTRY_INDEX.json
│   ├── contracts/            # Organized by domain
│   └── scripts/              # Search, add, validate
└── examples/                 # Usage examples
    ├── complete_lifecycle/
    ├── real_world_contracts/
    └── adapter_usage/
```

---

## Core Concepts

### Skill Contract (YAML Format)

```yaml
capability_id: "CODE_REVIEW_v1"
domain: "development"
risk_level: "R1"  # Controlled
description: "Review code for quality and security issues"

governance:
  allowed_archetypes: ["Analysis", "Execution"]
  allowed_phases: ["C", "D"]
  required_decisions: []
  required_status: "ACTIVE"

input_spec:
  - name: "code"
    type: "string"
    required: true
  - name: "language"
    type: "string"
    required: false
    default: "python"

output_spec:
  - name: "issues"
    type: "array"
  - name: "score"
    type: "integer"
    range: [0, 100]

execution:
  side_effects: false
  rollback_possible: true
  idempotent: true
  execution_type: "EXECUTABLE"

audit:
  trace_level: "Full"
  required_fields: ["timestamp", "actor", "inputs", "outputs"]
```

---

## Relationship to CVF Versions

| Version | Type | Focus |
|---------|------|-------|
| v1.0 | Core | Phase-based governance |
| v1.1 | Core Extension | Agent archetypes, execution spine |
| v1.2 | Capability Extension | Skill contracts, registry model |
| **v1.3** | **Implementation Toolkit** | **SDK, CLI, adapters, CI/CD** |

v1.3 does NOT replace v1.2. It **implements** v1.2's specifications.

---

## CVF Compliance

This toolkit is **CVF-compliant** and follows all governance rules:

- ✅ Deny-first policy for contracts
- ✅ Risk-based controls (R0-R3)
- ✅ Lifecycle enforcement (PROPOSED → ACTIVE)
- ✅ Full audit trails
- ✅ Agent-agnostic design

---

## License

CC BY-NC-ND 4.0 License — see [LICENSE](../../LICENSE)

---

**v1.3 makes CVF actionable. Governance is no longer just documentation.**
