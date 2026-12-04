# Event Contracts

**Status: Proposed.**

## Envelope

An illustrative event envelope contains `event_id`, `event_type`, `schema_version`,
`occurred_at`, `producer`, `correlation_id`, optional `workload_ref`/`component_ref`,
and a typed `data` payload. IDs and timestamps require documented format and authority.

## Delivery semantics

Before consumers depend on events, specify ordering scope, at-least/at-most-once
delivery, durability, replay, retention, deduplication, and schema evolution. Consumers
must tolerate duplicates and unknown optional fields where the contract permits.
Events should not be treated as an authoritative state store without such guarantees.

## Privacy and security

Authenticate producers, authorize subscriptions, validate schemas, and bound payload
size. Do not include raw prompts, credentials, personal data, or sensitive tool output
by default. Event content is untrusted at the consumer boundary.

## Candidate events

Workload accepted/state changed/terminal, component readiness changed, and resource
allocation outcome are candidate event types only; no event broker is selected.

