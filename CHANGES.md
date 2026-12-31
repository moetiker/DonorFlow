# Changelog

All notable changes to DonorFlow are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
except that the first subsection is called `New` rather than `Added`. The release
workflow matches on `### New`; renaming it silently drops the section from the
release notes.

This project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### New

### Changed

- Updated the indirect development dependency `js-yaml` to 4.3.3, which fixes the
  advisory GHSA-2xrw-5p2q-h55j.

### Fixed

## 1.3.0 - 2026-12-31

### New

- With the login through an OpenID Connect provider configured, the password of a
  user can be removed under "Users". The last password cannot be removed.

## 1.2.0 - 2026-12-31

### Changed

- With the login through an OpenID Connect provider configured, the login page
  no longer offers the password login. It moved to `/login/emergency`, for the
  time the provider is down. Installations without a provider keep the password
  login on the login page.

## 1.1.0 - 2026-12-30

### New

- Login through an OpenID Connect provider such as Authelia, beside the password
  login. Only people listed under "Users" get in. See the README for the
  settings.
- With this login configured, users can be created without a password.

### Changed

- Updated the indirect dependency `minimatch` to 11.0.30, which fixes the
  advisory GHSA-p9q2-3w37-w9wr.
- Updated Next.js to 16.5.3, nodemailer to 11.4.1 and react-chartjs-2 to 6.0.2.
- Updated next-intl to 4.17.5, react-hook-form to 7.94.0, @hookform/resolvers to
  7.1.0, chart.js to 4.6.4, papaparse to 5.7.2 and write-excel-file to 4.1.24.

### Fixed

- Deleting a user or changing a username ends the open sessions of this user.
  Before, they stayed valid for up to 30 days after the last use.

## 1.0.3 - 2026-12-22

### Changed

- Updated the indirect dependencies `mysql2` to 3.27.0 and `semver` to 6.3.2 and
  7.8.6, which fixes the advisories GHSA-f763-mv98-7rv9 and GHSA-rfgr-cjwv-66j6.
- Updated nodemailer to 10.6.4, chart.js to 4.6.3, @hookform/resolvers to 7.0.12
  and write-excel-file to 4.1.21.

## 1.0.2 - 2026-12-07

### Fixed

- Restarting the `donorflow` service no longer logs "Failed with result
  'exit-code'" for the stopped instance; the unit treats exit status 143
  (SIGTERM) as a clean stop.

## 1.0.1 - 2026-12-07

### Fixed

- Dependency update: `cross-spawn` 7.1.2, `dompurify` 3.5.1 and `minimatch`
  11.0.10 (via `typescript-eslint` 8.74.0) close all advisories reported by
  `pnpm audit`.

## 1.0.0 - 2026-12-01

### Changed

- The "Built with" list on the About page now also names Node.js, React, Zod, next-intl and Chart.js, and each entry links to the tool's website.

## 0.6.26 - 2026-12-01

### Fixed

- The build container installs corepack from npm, because Node.js 26 no longer includes it. Without it the deploy build stopped at `corepack enable`.

## 0.6.25 - 2026-12-01

### Changed

- Updated next-intl to 4.16.2, chart.js to 4.6.2, bootstrap to 5.3.9 and papaparse to 5.7.1.
- DonorFlow now runs on Node.js 26 LTS instead of Node.js 24. The deploy installs Node.js 26 on the server through mise.

## 0.6.24 - 2026-11-26

### Changed

- In the sponsor dialog, "Add recipient" now opens a separate window listing all members and active groups. Several can be ticked at once, and OK adds them to "Assigned to" and closes the window.

## 0.6.23 - 2026-11-26

### Changed

- Updated nodemailer to 10.6.1, next-intl to 4.15.3, react-bootstrap-typeahead to 6.4.2 and TypeScript to 6.0.3.

## 0.6.22 - 2026-11-26

### Changed

- Dependencies are installed with pnpm (`pnpm install`) instead of npm; the server build uses pnpm as well.
- Releases are made on GitHub through "Create release PR"; the version is no longer raised by the deployment.

## 0.6.21 - 2026-11-26

### New

- A patron can support several members and groups at once. Every donation is credited to exactly one member or group; the donation form pre-fills it from the patron's assignments.
- Groups can be dissolved. Their members are released, and their donations stay in the reports and club totals.
- One group can be flagged as the club pool. Patrons left without a recipient are handed over to it.
- Member mailing: the season's letter (PDF) with status link and address list, or a reminder with the current figures that lists only the patrons who already paid. Sending runs in throttled batches and resumes after a restart.
- Address lists as CSV, Excel and PDF on the status page and from the members and groups overviews.
- Fiscal years can be renamed.
- Demo seed for screenshots and local trials (`db:seed`, login `demo` / `demo1234`).

### Changed

- Status pages, exports, reports and the mailing count only a recipient's own donations; group status pages list only group-assigned patrons and group donors.
- When a member or group is deleted, its donations go to the patron's remaining recipient, or to the club pool when none is left. Deleting says what is handed over.
- The "not yet donated" list on status pages is grouped and highlights patrons who gave last year.
- New theme and app icon; the login page shows the club name.
- Next.js 16.4.6 and Nodemailer 10.1.4, with further dependency updates that close known advisories.

### Fixed

- Spreadsheet formulas in CSV exports are neutralised.
- Findings of a security review are fixed.

## 0.6.0 - 2026-05-11

### New
- **CSV Import API**: New import endpoint with upsert logic for bulk data updates
- **Member Contact Fields**: Email and phone fields added to member forms
- **Fiscal Year Filters**: Fiscal year selector added to performance reports, shares reports, and donations modal on groups page
- **Performance Detail Modal**: Deeper analytics view for donation performance
- **Sponsors Without Donations**: Feature to identify sponsors who haven't donated

### Changed
- Replace browser `confirm()` dialogs with DeleteConfirmModal throughout the application
- Extract `useCurrentFiscalYear` hook to eliminate code duplication
- Consolidate UI components for better consistency
- Update Next.js to 16.x and all dependencies to latest versions

### Fixed
- Build: Add dummy DATABASE_URL for Prisma generate in Docker
- Deploy: Use prod.db as default for status token generation
- UI: Separate in-kind donations section in status page and detail modal
- Status: Respect donation-level assignment overrides
- Add missing translation keys (groups.group)

### Removed
- Local development files from repository (now gitignored):
  - `.mise.toml`, `.deployignore`, `backup-setup.sh`
  - `sync-db.sh`, `deploy.sh`, `ecosystem.config.js`
- `.planning/` directory from repository (now gitignored)

### Technical
- Remove dead code and improve UserModal consistency
- Clean up repository structure for better maintainability

## 0.5.0 - 2026-01-22

### New
- **In-Kind Donations (Sachspenden)**
  - New donation type for non-monetary contributions
  - Description field for in-kind donations
  - Dedicated section in status pages and detail modals
  - Included in performance reports and PDF export

- **Public Status Pages**
  - Shareable links for members and groups to view their donation progress
  - Mobile-optimized responsive design
  - Auto-detect browser language (de, en, fr, it)
  - LYBUNT (Last Year But Unfortunately Not This) detection highlights
  - Group view with accordion for member details
  - Progress bars with color-coded achievement levels

- **Status Link Management**
  - Copy-to-clipboard buttons on members and groups pages
  - Auto-generated secure tokens for each member/group
  - Public API endpoints for status data

- **New Deployment System**
  - Podman-based container builds for reproducible Linux binaries
  - Atomic deployments with automatic backup/rollback
  - Switched from pm2 to systemd user service
  - Automatic version bumping with git tags
  - Database preserved across deployments
  - Schema auto-sync on deploy

### Changed
- Donation model now supports assignment override (can differ from sponsor's default)
- Status pages respect donation-level assignment overrides

### Technical
- Added `Dockerfile.build` for Podman builds
- New `deploy.sh` script with Podman + systemd support
- `ecosystem.config.js` uses `__dirname` for portable paths
- Added `.env.production.example` template
- Deployment structure changed to `/path/current/` with backups

## 0.2.1 - 2025-11-03

### Changed
- **Performance Reports**: Group donations report now shows same columns as member report
  - Added Target, Actual, Difference, and Achievement columns to group stats
  - Group targets calculated as sum of member targets
  - Unified table structure for easier comparison
- **Achievement Calculation**: Members/groups without targets (target = 0) now show 100% achievement
- **Sorting**: Both member and group reports now sorted by achievement percentage (highest first)

### Fixed
- Group donations report table structure consistency
- Achievement percentage logic for zero targets

## 0.2.0 - 2025-11-03

### New
- **Multi-language support** (German, English, French, Italian)
  - Browser language auto-detection
  - Language switcher in navigation
  - Locale-aware number formatting (CHF with locale-specific separators)
  - Locale-aware date formatting
  - Fallback to English for unsupported languages
- **i18n infrastructure**
  - next-intl integration
  - Translation files for all 4 languages (~340 keys each)
  - Locale-aware formatters utility
  - localStorage + cookie persistence

### Changed
- All UI components updated with translation support
- Number formatting now respects locale (de-CH uses apostrophe separator)
- Date formatting adapts to locale
- Navigation now includes language switcher dropdown

### Technical
- Added `next-intl@^3.0.0` dependency
- Created i18n configuration files
- Updated all pages and modals with useTranslations hooks
- Implemented locale detection logic with regional support (de-AT, de-DE, de-CH → de)

## 0.1.0 - 2025-11-02

### New
- Initial release of DonorFlow
- Member management with groups
- Sponsor assignment (to member or group)
- Donation tracking
- Fiscal year management
- Target setting per member per fiscal year
- Performance dashboard
- PDF report generation
- User authentication with NextAuth.js
- CSV import for members and sponsors
- Settings page for organization configuration

### Technical
- Next.js 15 with App Router
- TypeScript
- SQLite database with Prisma ORM
- React-Bootstrap 2.10 UI
- NextAuth.js 4 authentication
- jsPDF + html2canvas for PDF export
- mise for Node.js version management

---

**Format**: [Major.Minor.Patch]
**Types**: Added, Changed, Deprecated, Removed, Fixed, Security
