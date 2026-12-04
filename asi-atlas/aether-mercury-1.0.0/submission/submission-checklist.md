# Submission and Release Checklist

## Project narrative

- [ ] Describe Mercury outputs as investigation priorities, not direct satellite mercury detection, confirmed contamination, human exposure, diagnosis or causality.
- [ ] Clearly separate implementation evidence, proposed pilot scope, and future capability.
- [ ] Present all proposed timelines and performance targets as targets, not achieved results.
- [ ] Do not present DIOS or MEVI as current integrated production functionality without a separately verified implementation.

## Engineering evidence

- [x] Current four-repository architecture and provider-credential flow documented.
- [x] Focused provider-credential tests recorded: 8 Python Geospatial tests and Gateway fallback regression passed in the referenced workspace snapshot.
- [x] Edited PHP and Portal JavaScript files passed syntax checks at the time of those changes.
- [ ] Full CI suites pass under locked dependencies for every source repository.
- [ ] Auth/Gateway/Geospatial contracts and cross-user/organization isolation pass in staging.
- [ ] Queue worker and Redis outage/retry/cancel/decryption behavior pass.
- [ ] Browser, accessibility and mobile workflow acceptance passes.
- [ ] Production build, SBOM, dependency/license/security scans and image provenance are reviewed.

## Production and governance

- [ ] Deployment, readiness, monitoring, backup/restore and rollback are rehearsed.
- [ ] Secrets and Auth metadata are protected at rest and in backups; rotation is tested.
- [ ] External provider terms, licenses, attribution, data quality and geographic permissions are approved.
- [ ] Independent field/laboratory validation protocol and scientific review are approved.
- [ ] Privacy, legal, community, data-sharing, retention/deletion and incident response approvals are complete.
- [ ] Release owner records commit/image IDs, environment, test artifacts, open risks and approvals.

**Current state: NOT PRODUCTION ACCEPTED.** The checkboxes above are release criteria, not assertions that they have all been completed. See [release readiness](../release/release-readiness.md).
