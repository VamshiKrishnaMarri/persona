# Security Policy

Persona handles personal data (photos, preferences, context). We take security
and privacy seriously. The security architecture is documented in
[`docs/0010-security.md`](docs/0010-security.md).

## Reporting a vulnerability

**Please do not open a public issue for security problems.**

Report privately via one of:

- GitHub's [private vulnerability reporting](https://github.com/VamshiKrishnaMarri/persona/security/advisories/new)
- Email **security@persona.app**

Please include: a description, reproduction steps or a proof of concept, the
affected component, and any suggested remediation.

## What to expect

| Stage                 | Target                        |
| --------------------- | ----------------------------- |
| Acknowledgement       | within 3 business days        |
| Initial assessment    | within 7 business days        |
| Fix / mitigation plan | communicated after assessment |

We will keep you informed throughout and credit you (if you wish) once the issue
is resolved.

## Supported versions

Persona is pre-1.0 and under active development. Only the latest `main` is
supported for security fixes.

## Handling of secrets

Secrets are provided exclusively through environment variables, validated at
process start (see [`packages/config`](packages/config)). No secret is ever
committed to the repository; `.env` is git-ignored and only `.env.example`
(placeholders) is tracked.
