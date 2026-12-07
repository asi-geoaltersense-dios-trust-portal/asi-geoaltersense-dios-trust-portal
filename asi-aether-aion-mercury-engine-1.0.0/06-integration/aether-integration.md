# AION–AETHER Integration Contract

**Status: Proposed; production destinations are configured, but live integration is unverified.**

The PHP application is configured for
`https://aether-aion-mercury-engine.arybit.co.ke`. Its geospatial and alteration
clients target `https://aion-mercury-engine.arybit.co.ke`, and its AI gateway
client defaults to `https://aether-aion-mercury-engine.arybit.co.ke`. These hostnames do
not define an integration contract or confirm that the services are reachable.
Authentication requests default to
`https://aether-keystone-identity.arybit.co.ke`, and mission persistence uses
`https://aether-aion-mercury-strata-engine.arybit.co.ke`. Credentials and
environment-specific settings remain external configuration.

## Complementary responsibilities

| AETHER — infrastructure | AION — engine |
| --- | --- |
| Platform services and control plane | Engine capability contracts and composition |
| Infrastructure orchestration and deployment coordination | Model inference execution contracts |
| Identity/access management and governance | Engine-side authorization enforcement of trusted context |
| Knowledge and agent infrastructure | Computational execution and resource requests |
| Platform-wide observability | Workload runtime and engine-level telemetry |

AETHER integrates and orchestrates platform concerns. AION executes intelligence
workloads. AETHER does not replace AION or own its internal execution.

## Integration boundary

```mermaid
sequenceDiagram
    participant App as Application
    participant Aether as AETHER platform services
    participant Aion as AION engine boundary
    participant Adapter as AION domain adapters
    participant Model as Model or compute provider

    App->>Aether: Authenticate and obtain authorized platform context
    Aether->>Aion: Submit signed/trusted identity and policy context
    Aion->>Aion: Validate contract and enforce engine boundary
    Aion->>Adapter: Execute authorized workload
    Adapter->>Model: Provider-specific call under bounded credentials
    Model-->>Adapter: Result or provider failure
    Adapter-->>Aion: Normalized outcome and telemetry
    Aion-->>Aether: Workload status, safe result, engine telemetry
    Aether-->>App: Platform-integrated response
```

This sequence is illustrative. It does not prescribe token format, trust keys, transport,
endpoint path, or deployment topology.

## Contract areas

1. **Authentication:** mutually authenticated service identity or a reviewed,
   verifiable delegated identity. Do not trust unsigned identity headers.
2. **Authorization:** platform policy context is conveyed with verifiable scope and
   expiry; AION rejects missing/invalid context and enforces engine resource/action limits.
3. **Engine discovery:** expose only approved capability metadata and availability;
   discovery never grants invocation permission.
4. **Inference requests:** typed input, model/capability reference, limits, deadline,
   caller scope, correlation ID, and data handling policy.
5. **Compute requests:** declared requirements and quotas; AION reports resource
   allocation intent/outcome, while AETHER/platform coordinates infrastructure as agreed.
6. **Runtime submission:** bounded workload envelope; acceptance distinct from completion.
7. **Execution status:** authorize every status/result request; distinguish terminal from
   pending and cancellation requested from cancellation confirmed.
8. **Events:** versioned events with documented ordering, deduplication, privacy, and
   replay semantics before operational use.
9. **Telemetry:** engine emits minimized workload telemetry; AETHER correlates platform
   signals. No raw prompt collection by default.
10. **Errors:** stable safe codes and correlation references; do not expose credentials,
    internal stack traces, or sensitive infrastructure details.

## Atlas browser console logs

The Atlas Mercury console bridge sends redacted browser log events to the Aether Mercury
API at `https://aether-aion-mercury-engine.arybit.co.ke/geoaltersense/asi_atlas_aether_log`.
The bridge omits browser credentials, batches at most ten events, and retries batches
that are not accepted. The API validates the browser origin and payload, sanitizes
fields again server-side, and appends JSON Lines records to the private root-level file
`asi_atlas_aether-X.Y.Z.log` (default version `1.0.0`). Direct web access to these log
files is denied; each versioned file is capped at 1 MiB.

The authenticated Mercury deployment uploader requests a bounded snapshot of the
matching versioned log through the deployment receiver. It verifies the byte count and
SHA-256 response headers before atomically saving
`log/asi_atlas_aether-X.Y.Z.log` under the selected local engine source. A not-yet-created
remote log is returned as a valid empty snapshot. The application error log remains a
separate file, `log/error_log.log`.

## Standalone mode

AION may operate independently in a suitable environment if local or external
equivalents provide identity, access policy, secrets, isolation, limits, audit, and
operations controls. Absence of AETHER does not justify unauthenticated execution.
Integrated and standalone behavior must state which provider supplies each control.

## Open decisions

Delegated identity format, token audience/expiry, service discovery, event transport,
data residency, tenant model, and responsibility for durable workload state require
joint maintainer and security review. The configured destinations above do not
change those open contract decisions.

Related: [ADR-0002](../02-architecture/architectural-decisions/ADR-0002-aion-aether-boundary.md),
[service contracts](../05-interfaces/service-contracts.md), [security](../07-security/README.md).

