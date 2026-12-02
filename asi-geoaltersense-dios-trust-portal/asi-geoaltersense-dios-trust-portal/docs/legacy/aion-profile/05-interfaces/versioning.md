# Versioning and Compatibility

**Status: Proposed.**

## Contract versioning

Version public contracts independently from internal implementation. A non-breaking
addition may include an optional field only when old consumers safely ignore it.
Removing/renaming fields, changing requiredness or semantics, narrowing valid values,
or changing security behavior is potentially breaking.

## Compatibility policy

Before a contract is stable, label it Proposed and permit change with review. After
approval, define supported versions, deprecation notice, migration guidance, and
retirement criteria. Do not promise a support window without maintainer capacity.

## Schema evolution

Use explicit schema versions and compatibility tests. Avoid ambiguous defaults and
silent coercion. Unknown enum values and fields require specified behavior. Event
producers and consumers need separate compatibility checks.

## Releases

Use semantic versioning only after a maintained software artifact and compatibility
policy exist. Repository documentation changes are recorded in [CHANGELOG.md](../../CHANGELOG.md);
that alone does not version an API.

