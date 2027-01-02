# Publishing Planetary

Only **Publish release** in [GitHub Releases](https://github.com/Planetary-e/planetary/releases/new) requests distribution. This includes published prereleases. A draft, a tag push, a pull request, a merge or editing the release notes will not start packaging. Pull requests and pushes to main run the [validation suite](../.github/workflows/local-network.yml), including the web compilation used by the tests.

1. Choose the next version and increment the build number in [macos/build.mjs](../macos/build.mjs) through a PR. Use a patch for fixes, a minor version for new features, and a major version for breaking changes. Wait for the intended main revision to pass CI.
2. Select or create a tag on that revision, for example `v0.13.0` for version `0.13.0`. Numbered prereleases such as `v0.13.0-rc.1` are supported. Mark these as prereleases. Use a fresh tag for each release. Restrict release rights and protect version tags.
3. Include release notes and publish in GitHub. GitHub displays the release immediately. The installer appears after [the release workflow](../.github/workflows/release.yml) completes. Do not have a different workflow publish with its default token, which can suppress the release event.
4. Verify the full Apple silicon Mac ZIP and SHA256SUMS.txt on the release page. In the download directory run `shasum -a 256 -c SHA256SUMS.txt`. The app includes English and Spanish voice and a separate local model setup command. The Windows and iOS targets are excluded until they support the same product.

The workflow checks main ancestry and version, repeats CI on the tagged commit, runs native app and voice tests, checks both model downloads in a temporary profile, and verifies the archive. Only the last job may attach files. Existing assets are never overwritten. For transient failures rerun the failed jobs. Inspect any partial upload before retrying. For code changes publish a new version. Release assets must be mutable during upload.

## Apple distribution

Without credentials the app retains its ad hoc signature and lacks notarization. Disclose this in the notes. Set the Actions variable `REQUIRE_MAC_SIGNING=true` to block unsigned releases. Configure these Actions secrets together for Developer ID distribution.

- `MAC_CERT_P12_BASE64` and `MAC_CERT_PASSWORD` hold a base64 Developer ID Application certificate with its private key and export password.
- `ASC_KEY_BASE64`, `ASC_KEY_ID` and `ASC_ISSUER` hold the base64 App Store Connect team API private key, key ID and issuer ID.

Partial configuration or failed signing stops publication of the ZIP. Keep credentials outside Git. Test the first signed prerelease on a clean Mac before announcing it.

## Windows x64 candidate

Keep the four-part version in packaging/windows/desktop/Planetary.csproj synchronized with the Mac version and build. Only a published release runs the Windows packaging job. It publishes the self-contained runtime to staging, prepares pinned speech assets, builds a per-user Inno Setup installer and checks a clean install, reinstall, disposable launch, English and Spanish synthesized speech round trips and uninstall with a preservation sentinel. No microphone or external account is used. Expect separate data volumes because the speech runtime is large.

The first candidate stays a seven-day workflow artifact. Keep PUBLISH_WINDOWS unset until the full artifact passes a clean Windows PC review. The current candidate is unsigned. Verify publisher and license requirements before distribution. On the clean PC test the complete checks in [Windows first use](windows.md) with synthetic projects, including a real version-to-version upgrade, optional model downloads, sleep, quit, reopen and uninstall. Reinstalling the same build in CI does not prove upgrade compatibility. Only after approval, set PUBLISH_WINDOWS=true for a subsequent published release to attach the EXE, data volumes and windows-sha256.txt. Windows failure does not block Mac delivery.
