# Security Policy

## Reporting a vulnerability

Do not open a public issue for a suspected vulnerability, exposed credential, or privacy incident. Contact the rifKANDO security owner privately with the affected URL or component, reproduction steps, impact, and any relevant logs. Do not include customer data, payment information, identity documents, tokens, passwords, or private keys in the report.

The security owner should acknowledge the report within two business days, triage severity, revoke or rotate exposed credentials, contain active exploitation, and document the resolution in the administrative audit trail.

## Required GitHub repository settings

These controls are configured in GitHub, not in application code. Enable them before public launch:

- Enable the dependency graph, Dependabot alerts, and Dependabot security updates.
- Enable secret scanning and push protection. Review every alert as a potential exposure, even if the secret has been revoked.
- Enable GitHub Code Security before adding CodeQL and dependency-review required checks for a private repository. Those GitHub features may require an eligible plan.
- Protect `main`: require pull requests, require the `Quality Gate` check, require the `Repository and dependency security` check, dismiss stale approvals, and block force pushes and direct pushes.
- Restrict repository administrators and Actions workflow write access to trusted maintainers.

## Production perimeter checks

The API host gate activates when Railway supplies RAILWAY_SERVICE_ID and
RAILWAY_ENVIRONMENT_NAME=production. Keep the public Host api.rifkando.com
unchanged through Cloudflare. The generated Railway URL is deliberately not
an API or release-monitor endpoint. Leave RIFKANDO_RAILWAY_RELEASE_ORIGIN
unset for this service; use Railway deployment status and the public API check.
Before rollout confirm no external integrations use that generated URL.
Verify the public health, readiness, and catalog after rollout. If the public
hostname returns 421, roll back to the previous healthy Railway deployment
before investigating proxy Host overrides. Do not disable the Cloudflare proxy.
This gate does not authenticate Cloudflare or prevent traffic reaching Railway.

- Verify the storefront and public API separately. Record status, TLS/security headers, and readiness. A Cloudflare challenge is inconclusive; do not disable protections just to make a monitor pass.
- In Railway, inventory public domains and inherited Railway hostnames, then compare them to Cloudflare, release verification, webhooks, and health checks. An HTTP 200 through the public API hostname does not establish origin isolation. Do not remove a hostname or require proxy authentication until those dependencies and a rollback route are known.
- Production backup credentials belong only in the backup step. The in-workflow main-branch condition prevents accidental dispatch on another branch; it is not a substitute for an enforced GitHub environment deployment-branch policy. Verify enforced rules and migration feasibility before moving repository secrets.
- Confirm the backup database role and R2 key are separate from runtime credentials and scoped for backup and retention. Verify these settings in the providers without exporting secret values or triggering a production backup as an audit probe.
- Confirm Cloudflare and Railway are deploying the intended revision and how each can be rolled back independently. A successful GitHub push does not prove either deployment completed.

## Release rule

Do not deploy a release with unresolved critical or high security findings. A temporary exception requires a written risk decision, an expiry date, a compensating control, and an owner responsible for removal.
