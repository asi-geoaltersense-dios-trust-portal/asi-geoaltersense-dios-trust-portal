# Development Status

**Overall status: Early-stage architecture and identity foundation.**

## Repository evidence

The repository contains a Python ASGI service implementation and automated tests.
Its configured production hostname is
`https://aion-mercury-engine.arybit.co.ke`; configuration alone does not establish a
live deployment, production connectivity, or model-serving availability. The
architecture documentation remains proposed unless a document states otherwise.

## Status vocabulary

Apply the following labels to capabilities and contracts:

| Status | Meaning and evidence expectation |
| --- | --- |
| Proposed | A design direction under discussion; not an approved contract or implementation. |
| Specified | Responsibilities and behavior are documented and reviewed to the stated scope; no implementation is implied. |
| In development | Code exists but is incomplete; identify its repository/branch and known gaps. |
| Implemented | Code implementing the stated scope exists; link to code and describe limits. |
| Tested | Named automated or manual tests passed for a stated version and environment. |
| Production validated | Operational evidence exists for a stated production deployment and period; owner approval is required. |
| Deprecated | No longer recommended; identify replacement and removal/migration expectations. |

Do not skip evidence when moving between labels. Documentation-only artifacts do not
raise the implementation status of the system they describe.

## Current documentation status

This repository is **In development** as a documentation foundation. Its architectural
direction and proposed integration contracts are **Proposed** pending review. Automated
documentation checks may be **Tested** only for the specific checks and revision that
pass; that status does not apply to AION services.

## Status changes

Every document defining a significant capability should state status near its title.
When evidence changes, update the relevant specification and link to code, tests, or
operational evidence. Do not assign arbitrary completion percentages or dates.

