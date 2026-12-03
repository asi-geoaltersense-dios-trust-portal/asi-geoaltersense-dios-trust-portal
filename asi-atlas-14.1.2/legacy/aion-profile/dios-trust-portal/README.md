# DIOS Trust Portal Documentation — Historical Prototype

This directory documents the Data Integrity, Oversight and Stewardship (DIOS) concept and an earlier API prototype described in historical project snapshots. It is **not the source directory for the current Portal application** and is not evidence that DIOS is part of the currently referenced Mercury production API.

The current Portal source is the separate `asi-geoaltersense-dios-trust-portal` repository. The currently referenced Geospatial API routes do not establish an integrated DIOS review, evidence-upload or audit service. Do not call `/dios/*` routes or advertise DIOS capabilities as live unless a separately maintained implementation has been deployed and verified.

Historical workflow, validation, confidence and feedback material is retained for product discovery:

- [Workflow concept](workflows/README.md)
- [Validation design](validation/README.md)
- [Confidence and uncertainty design](confidence/README.md)
- [Feedback and evidence review](feedback/README.md)

Any future DIOS service requires approved review roles, jurisdiction scoping, assignment and separation of duties, managed persistence, evidence lifecycle controls, privacy/retention rules, audit assurance and full authorization testing. A review decision is not laboratory confirmation, proof of contamination, or a clinical certification.
