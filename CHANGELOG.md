# Changelog

## [0.3.0](https://github.com/hotcodepush-team/capacitor-live-updates/compare/v0.2.0...v0.3.0) (2026-12-23)


### ⚠ BREAKING CHANGES

* An iOS app on CocoaPods moves to Swift Package Manager before it updates the plugin. See BREAKING.md.

### Features

* drop CocoaPods support ([#68](https://github.com/hotcodepush-team/capacitor-live-updates/issues/68)) ([a4cfa2d](https://github.com/hotcodepush-team/capacitor-live-updates/commit/a4cfa2dc6e91e4618a7d923d2efb6719a66bb20d))
* support Capacitor 9 ([#67](https://github.com/hotcodepush-team/capacitor-live-updates/issues/67)) ([7f27489](https://github.com/hotcodepush-team/capacitor-live-updates/commit/7f2748943a6f4ec346618de830510b57059d12f2))

## [0.2.0](https://github.com/hotcodepush-team/capacitor-live-updates/compare/v0.1.1...v0.2.0) (2026-11-08)


### ⚠ BREAKING CHANGES

* setAttributes(attributes) with the record itself, Record<string, string | null>, becomes setAttributes({ attributes }) with an options object { attributes: Record<string, string | null> }.

### Features

* setAttributes takes { attributes } ([#64](https://github.com/hotcodepush-team/capacitor-live-updates/issues/64)) ([3c08619](https://github.com/hotcodepush-team/capacitor-live-updates/commit/3c0861958d4aa690fee0daddc13024539f128540))

## [0.1.1](https://github.com/hotcodepush-team/capacitor-live-updates/compare/v0.1.0...v0.1.1) (2026-11-08)


### Bug Fixes

* **readme:** install the package from npm ([#62](https://github.com/hotcodepush-team/capacitor-live-updates/issues/62)) ([19a33d7](https://github.com/hotcodepush-team/capacitor-live-updates/commit/19a33d73a53f4614c8c311b2ab507aa1091a83ba))

## 0.1.0 (2026-11-04)


### Features

* initial release ([#59](https://github.com/hotcodepush-team/capacitor-live-updates/issues/59)) ([918b21a](https://github.com/hotcodepush-team/capacitor-live-updates/commit/918b21a1ba2a7792388e27c0017838fcfc602f2e))
