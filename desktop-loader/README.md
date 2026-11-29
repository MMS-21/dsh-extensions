# Harness particle orb startup loader

Installed into D:/DSH/resources/app.asar on 26 November 2026.

Uses the user-supplied particle-orb-loader-v5.html animation, preserving its particle equations, colors, 1.9-second completion orbit and 650ms fade. Removes standalone demo autostart. The overlay follows the host background, sits outside the React root, and completes after the native frontend application mount succeeds. Boot exceptions dismiss the overlay so native error handling remains available. Reduced motion skips the completion orbit and fade.

Pinned desktop frontend: index-Ciz7DZxv.js, desktop 0.2.2-rc.5. Changes only dist/index.html and the application-mount completion/error hook in that JS entry. The archive writer preserves other entries and updates modified entry integrity hashes. A desktop update may replace this customization.

Verification: both JavaScript syntax checks passed; isolated Edge rendering/completion/cleanup checks passed with normal and reduced motion; visual screenshot inspected; Electron read both staged ASAR entries and confirmed their hashes; installed archive hash matches the verified candidate. No complete signed-in desktop startup is claimed.

Evidence and rollback archive: D:/DSH/loader-work (backup-path.txt identifies the original app.asar copy). Restore that archive to D:/DSH/resources/app.asar while DSH is closed to undo. Existing profile data and extensions are untouched.

prepare.py is a single-use patch builder for the original frontend snapshots in D:/DSH/loader-work; do not run against already-patched snapshots. verify.mjs runs an isolated animation test, without opening a personal DSH session.
