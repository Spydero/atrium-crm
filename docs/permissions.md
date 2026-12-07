# Permissions

Brokerage roles rank owner, admin and broker. Legacy agent normalizes to broker. Check the route's required minimum and organization scope independently. Authentication reloads current membership and rejects disabled users or suspended brokerages.

Ops requires platform operator or super access. Brokerage ownership alone grants no Ops access. Public guide, shortlist and client-chat URLs have separate access rules. Treat their tokens as credentials. Never include them in logs or screenshots of real data.

Review cross-organization reads, writes, linked IDs, private attachments and role changes whenever access rules change. See securityRegression.test.ts and tests/test_contracts.py.

Treat request logs and Audit as restricted operational records. Scope database investigations to the affected brokerage. Never expose platform-wide activity to CRM users. See [logging](logging.md).
