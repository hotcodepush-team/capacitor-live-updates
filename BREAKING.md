# Breaking Changes

This is a comprehensive list of the breaking changes introduced in the minor version releases while the package is on `0.x`.

## Versions

- [Version 0.3.x](#version-03x)
- [Version 0.2.x](#version-02x)

## Version 0.3.x

### CocoaPods is no longer supported

The plugin installs through Swift Package Manager only. An iOS app on CocoaPods moves to Swift Package Manager before it updates the plugin. Start with `npx cap spm-migration-assistant` and follow [Capacitor's guide](https://capacitorjs.com/docs/ios/spm#using-our-migration-tool).

An app on Capacitor 7 needs `@capacitor/cli` 7.6.7 or later.

## Version 0.2.x

### setAttributes takes an options object

`setAttributes` takes the attributes in the `attributes` field of one options object, like every other method:

```diff
- await HotCodePush.setAttributes({ plan: 'enterprise', userId: '42' });
+ await HotCodePush.setAttributes({ attributes: { plan: 'enterprise', userId: '42' } });
```
