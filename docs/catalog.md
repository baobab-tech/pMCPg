# Catalog

Browse it in the web UI under Servers. `pmcpg catalog search` still prints a "coming soon" note and makes no request.

The catalog is a public, read-only list of MCP servers and presets.

- **Server entries** list what each server does, how to install or reach it, which credentials it needs, and a suggested trust level.
- **Presets** are profile templates. Pick one, and the gateway lists the servers it needs and walks you through signing in to each. A preset becomes an ordinary profile you can change.
- The catalog stores no user data, needs no account and logs no queries. It builds on the [official MCP registry](https://github.com/modelcontextprotocol/registry).

General presets include Communication, Research and Coding.

## Social Impact Organizations collection

A curated set of presets for nonprofits, NGOs, foundations and development agencies. These organizations hold sensitive data about donors, staff and the people they serve, often with a small IT team. Each preset ships with stricter privacy defaults and read-only access where it makes sense.

| Preset | Typical servers | Defaults |
|---|---|---|
| **Fundraising and donors** | Donor CRM, email, calendar, shared drive | `strict` masking; approval before sending email or editing donor records |
| **Grants research** | Web search, open grant and funder data, document reader, notes | `standard` masking; approval before anything is sent out after reading web content |
| **M&E and reporting** | Spreadsheets, survey and data collection tools, databases, document drafting | `strict` masking; read-only on source data |
| **Communications** | Email, newsletter platform, social media scheduler, shared drive, image library | `standard` masking; approval before publishing or sending |
| **Program data** | Case management, beneficiary records, open development data (for example IATI) | `strict` masking; read-only; approval on every write |

Presets name types of servers, not vendors. You choose the specific servers your organization uses. To propose a preset or a server entry, open a pull request on the catalog.

## File format

One JSON file, `https://pmcpg.io/catalog/v1/catalog.json`, with a detached signature at `catalog.json.sig`. Schema: `src/catalog/schema.ts`.

```json
{ "format": 1, "serial": 42, "generatedAt": "…", "expires": "…", "servers": [], "presets": [] }
```

- `serial` goes up with every signed build. `expires` is set a few weeks after `generatedAt`.
- Each entry in `servers` is an official MCP Registry `server.json` (schema 2025-12-11), cut to the fields pMCPg uses: `name`, `title`, `description`, `version`, `repository`, `websiteUrl`, `icons`, `packages`, `remotes`.
- `packages[]`: `registryType` (`npm`, `pypi`, `oci`, `mcpb`), `identifier`, an exact `version` (no `latest`, no ranges), `fileSha256` (required for `mcpb`), `transport` (`stdio`), fixed `packageArguments`, and `environmentVariables` with `isSecret`. A secret variable has no default.
- `remotes[]`: `type` (`streamable-http` or `sse`), an `https` URL, and header names. Header values are never in the file.
- pMCPg's review sits in `_meta["io.pmcpg/curation"]`: `tier` (`baobab-built`, `approved`, `community`), `reviewedAt`, `reviewedBy`, `source`, `auth` (`none`, `oauth` with `registration` `dcr`/`cimd`/`manual`, or `header`; `credentials` are names only), `trust`, `privacy`, `approvalHints` (policy rules in `config.yaml` syntax), `audience`, `categories`, `samplePrompt`, `toolsHash`, `dataRetention` (`zdr`, `limited`, `retains`, `unknown`) with `retentionSource`, and `regions` (`us`, `eu`, `global`, `other`; empty when unknown).
- A preset has `id`, `name`, `description`, `audience`, `servers` (entry names from the same file), `privacy` and `approvals` (`open`, `balanced`, `careful`).

Entries are curated, not mirrored: each is a file under `website/catalog/`, added and changed by pull request.

## Propose a server

Each entry is one file, `website/catalog/servers/<slug>.json`; each preset is `website/catalog/presets/<id>.json`. Open a pull request that adds or changes one.

1. If the server is in the [official registry](https://registry.modelcontextprotocol.io), start from a draft: `bun run catalog:import <registry-name>` in `website/`. Otherwise copy a similar entry.
2. Replace every `TODO`. The build refuses a file that still has one.
3. Run `bun run catalog:build` in `website/`. It validates every file and rewrites `public/catalog/v1/catalog.json`. Commit both.

Checklist for the pull request:

- [ ] **Source read.** `curation.source` links the operator's own docs or repository, not a directory listing. The URL, sign-in type and package name come from that page.
- [ ] **URL check passed.** For a remote server, an `initialize` request to the URL answers as MCP (or with `401` and OAuth metadata). Note whether OAuth allows self-registration (`dcr`), a client metadata document (`cimd`), or needs a client ID made by hand (`manual`).
- [ ] **Version and hash pinned.** Packages name one exact `version`. An `mcpb` bundle has its `fileSha256`. For a remote server without sign-in, add `toolsHash` from the tool list you saw.
- [ ] **Trust labels set.** `trust` lists `private-data`, `external-content` and `can-send` where they apply; `privacy` is `strict` for donor, beneficiary, payment or health data; `approvalHints` asks before writes that move money or delete data.
- [ ] **Retention and region from the operator's pages.** `dataRetention` (`zdr`, `limited`, `retains`) needs `retentionSource`, the operator's privacy policy, DPA or data residency page. `regions` lists `us`, `eu`, `global` or `other`. Leave `unknown` and an empty list when the pages don't say; never guess. Local packages need no region.
- [ ] **Categories from the fixed list.** One or more of the 9 groups in `src/catalog/categories.ts`: `fundraising-crm`, `communications`, `files-docs`, `surveys-data`, `open-data-research`, `search-news`, `maps`, `projects-automation`, `developer-hosting`. The build refuses any other slug.
- [ ] **Plain description.** One or two sentences on what the tools read and change.

A maintainer reviews, signs and merges; see "Signing" below.

## What an approval covers

- **Packages** are approved at one exact version. `npm` runs as `npx -y name@version`, `pypi` as `uvx name==version`, `oci` as `docker run -i --rm image:version`. An `mcpb` bundle is checked against `fileSha256` before install. A new version needs a new review.
- **Remote servers** are approved per operator and URL; the operator can change its tools at any time. `toolsHash` records the tool list seen at review (`catalogToolsHash` in `src/catalog/tools-hash.ts`: sha256 over the sorted pin hashes). The web UI compares it with the server's current list and shows a note when they differ. It blocks nothing; tool pinning holds changes made after you connect.
- **Approval hints** apply to any server you run whose URL or package command matches an entry, including servers added by hand. Only `ask` hints count. They are read from the saved or bundled catalog, also when the catalog is turned off. The `open` preset skips them.

## Signing

The file is signed with Ed25519 over its exact bytes. The `.sig` file holds the 64-byte signature in base64, one line.

- The private key lives in the signer's OS keychain (`private-mcp-gateway` / `catalog/signing-key`), never on Vercel or in the repository.
- The gateway binary holds the public keys in `CATALOG_PUBLIC_KEYS` (`src/catalog/key.ts`) and accepts a file signed by any of them.

To make the production key (once, on the signing machine):

```bash
bun scripts/catalog-keygen.ts
```

Put the printed public key in `CATALOG_PUBLIC_KEYS`, set `CATALOG_KEY_IS_PLACEHOLDER` to `false`, and ship a release. To sign a build:

```bash
bun scripts/catalog-sign.ts website/public/catalog/v1/catalog.json
```

To rotate: make a new key with `--replace` on a second machine or after saving the old one, add its public key next to the old one, ship a release, sign with the new key, then remove the old public key in a later release.

## Fetching

- The gateway fetches the catalog only while the user browses it (the web UI's catalog page, `pmcpg catalog search`). Nothing fetches in the background. `catalog: { enabled: false }` in `config.yaml` turns it off.
- `verifyCatalog` (`src/catalog/verify.ts`) checks, in order: size (5 MB cap), signature, schema, `expires`, and `serial` not lower than the last one accepted. Any failure keeps the previous file.
- A verified file is cached in the data directory with its signature. Without a usable cache, the gateway uses a signed snapshot bundled in the binary.

---

[← Back to README](../README.md)
