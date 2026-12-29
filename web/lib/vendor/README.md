# Third-party files of the web pages

The repository's [THIRD_PARTY_NOTICES.md](../../../THIRD_PARTY_NOTICES.md) also travels in the extension's package:
what only the web pages use is listed here.

- **`signclient-2.25.0.min.js`**: WalletConnect's client for sites (`@walletconnect/sign-client`,
  `@walletconnect/core`, `@walletconnect/utils` 2.25.0), used only by the invitations page (`lib/wc.js`, which loads it
  when needed, with its integrity hash). The same file as in Cross_Chain, whose
  [vendor/README.md](https://github.com/ChainIntegrate/Cross_Chain/blob/main/vendor/README.md) says how to rebuild it.
  WalletConnect Community License Agreement, **not open source**: [signclient-2.25.0.LICENSE.txt](signclient-2.25.0.LICENSE.txt).
  Portions © 2025 Reown, Inc. All Rights Reserved. The other packages in the bundle and their licenses:
  [signclient-2.25.0.THIRD-PARTY.txt](signclient-2.25.0.THIRD-PARTY.txt).
- **`qrcode-generator-1.4.4.js`**: MIT, [qrcode-generator-1.4.4.LICENSE.txt](qrcode-generator-1.4.4.LICENSE.txt).
