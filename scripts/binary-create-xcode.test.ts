import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const APP_NAME = 'App.app';

// The processed Info.plist that Xcode leaves in the app, with invented values.
// The tests convert it to the binary format that Xcode writes.
const PROCESSED_INFO_PLIST = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleShortVersionString</key>
  <string>2.4.1</string>
  <key>CFBundleVersion</key>
  <string>57</string>
</dict>
</plist>
`;

// A fake npx for beside Node. Instead of running the CLI, it records its arguments, one per line, and its working directory.
const RECORDING_NPX =
  '#!/bin/sh\nprintf "%s\\n" "$@" > "$(dirname "$0")/arguments"\npwd > "$(dirname "$0")/directory"\n';

const SCRIPT_PATH = join(import.meta.dirname, 'binary-create-xcode.sh');

// The script runs inside Xcode, and Xcode and PlistBuddy run on macOS only.
describe.skipIf(process.platform !== 'darwin')('binary-create-xcode.sh', () => {
  let appPath: string;
  let homePath: string;
  let projectPath: string;
  let xcodeProjectPath: string;

  beforeEach(() => {
    projectPath = realpathSync(
      mkdtempSync(join(tmpdir(), 'binary-create-xcode-')),
    );
    xcodeProjectPath = join(projectPath, 'ios', 'App');
    mkdirSync(xcodeProjectPath, { recursive: true });
    appPath = join(projectPath, 'build', APP_NAME);
    mkdirSync(join(appPath, 'public'), { recursive: true });
    writeFileSync(join(appPath, 'Info.plist'), PROCESSED_INFO_PLIST);
    execFileSync('plutil', [
      '-convert',
      'binary1',
      join(appPath, 'Info.plist'),
    ]);
    writeFileSync(join(appPath, 'public', 'index.html'), '');
    homePath = join(projectPath, 'home');
    mkdirSync(homePath);
  });

  afterEach(() => {
    rmSync(projectPath, { force: true, recursive: true });
  });

  it('should create the binary with the version and build of the processed Info.plist, which the device reports, when the build archives', () => {
    const nodeDirectoryPath = installNode('bin');

    runScript({
      DEPLOYMENT_POSTPROCESSING: 'YES',
      PATH: `${nodeDirectoryPath}:/usr/bin:/bin`,
    });

    expect(readArguments(nodeDirectoryPath)).toEqual([
      'hotcodepush',
      'binary',
      'create',
      '--binary-version',
      '2.4.1',
      '--binary-build',
      '57',
      '--platform',
      'ios',
      '--embedded-bundle-path',
      join(appPath, 'public'),
      '--resource-file-path',
      join(appPath, 'hotcodepush.json'),
    ]);
  });

  it('should write the resource file alone when the build does not archive', () => {
    const nodeDirectoryPath = installNode('bin');

    runScript({
      DEPLOYMENT_POSTPROCESSING: 'NO',
      PATH: `${nodeDirectoryPath}:/usr/bin:/bin`,
    });

    expect(readArguments(nodeDirectoryPath)).toEqual([
      'hotcodepush',
      'resource-file',
      'write',
      '--platform',
      'ios',
      '--embedded-bundle-path',
      join(appPath, 'public'),
      '--resource-file-path',
      join(appPath, 'hotcodepush.json'),
    ]);
  });

  it("should hash and write into the product Xcode builds when the configuration's directory points elsewhere", () => {
    const nodeDirectoryPath = installNode('bin');

    runScript({
      CONFIGURATION_BUILD_DIR: join(projectPath, 'overridden'),
      PATH: `${nodeDirectoryPath}:/usr/bin:/bin`,
    });

    expect(readArguments(nodeDirectoryPath).slice(-4)).toEqual([
      '--embedded-bundle-path',
      join(appPath, 'public'),
      '--resource-file-path',
      join(appPath, 'hotcodepush.json'),
    ]);
  });

  it("should run the CLI in the project's directory, two levels above the Xcode project", () => {
    const nodeDirectoryPath = installNode('bin');

    runScript({ PATH: `${nodeDirectoryPath}:/usr/bin:/bin` });

    expect(
      readFileSync(join(nodeDirectoryPath, 'directory'), 'utf8').trimEnd(),
    ).toBe(projectPath);
  });

  it("should take Node from .xcode.env when Xcode's PATH has none", () => {
    const nodeDirectoryPath = installNode('xcode-env-node');
    writeXcodeEnv('.xcode.env', nodeDirectoryPath);

    runScript();

    expect(readArguments(nodeDirectoryPath)[0]).toBe('hotcodepush');
  });

  it('should take Node from .xcode.env.local over .xcode.env', () => {
    writeXcodeEnv('.xcode.env', installNode('xcode-env-node'));
    const nodeDirectoryPath = installNode('xcode-env-local-node');
    writeXcodeEnv('.xcode.env.local', nodeDirectoryPath);

    runScript();

    expect(readArguments(nodeDirectoryPath)[0]).toBe('hotcodepush');
  });

  it('should find Node through nvm when no .xcode.env names it', () => {
    const nodeDirectoryPath = installNvmNode();

    runScript();

    expect(readArguments(nodeDirectoryPath)[0]).toBe('hotcodepush');
  });

  it("should find Node through Homebrew's nvm on Intel, whose ~/.nvm holds no nvm.sh", () => {
    const nodeDirectoryPath = installNode('home/.nvm/versions/node/v24/bin');
    const nvmDirectoryPath = join(projectPath, 'usr', 'local', 'opt', 'nvm');
    mkdirSync(nvmDirectoryPath, { recursive: true });
    writeExecutable(
      join(nvmDirectoryPath, 'nvm.sh'),
      `nvm() { PATH="${nodeDirectoryPath}:$PATH"; }\n`,
    );

    runScript({ HOMEBREW_PREFIX: join(projectPath, 'usr', 'local') });

    expect(readArguments(nodeDirectoryPath)[0]).toBe('hotcodepush');
  });

  it.each([
    ['Volta', installVoltaNode],
    ['asdf', installAsdfNode],
  ])(
    'should find Node through %s when no .xcode.env names it',
    (_name, installManagerNode) => {
      const nodeDirectoryPath = installManagerNode();

      runScript();

      expect(readArguments(nodeDirectoryPath)[0]).toBe('hotcodepush');
    },
  );

  it('should find Node through fnm when no .xcode.env names it', () => {
    const nodeDirectoryPath = installFnmNode();

    runScript();

    expect(readArguments(nodeDirectoryPath)[0]).toBe('hotcodepush');
  });

  it("should find Node in Homebrew's bin when no .xcode.env names it", () => {
    const nodeDirectoryPath = installHomebrewNode();

    runScript();

    expect(readArguments(nodeDirectoryPath)[0]).toBe('hotcodepush');
  });

  it('should search the Apple silicon Homebrew prefix before the Intel one', () => {
    const appleSiliconNodePath = installNode('opt/homebrew/bin');
    installNode('usr/local/bin');

    runScript({
      HOMEBREW_PREFIX: `${join(projectPath, 'opt', 'homebrew')} ${join(projectPath, 'usr', 'local')}`,
    });

    expect(readArguments(appleSiliconNodePath)[0]).toBe('hotcodepush');
  });

  it.each([
    ['Homebrew', 'nvm', installHomebrewNode, installNvmNode],
    ['nvm', 'fnm', installNvmNode, installFnmNode],
    ['fnm', 'Volta', installFnmNode, installVoltaNode],
    ['Volta', 'asdf', installVoltaNode, installAsdfNode],
  ])(
    'should take the Node of %s before the one of %s',
    (_first, _second, installFirst, installSecond) => {
      const nodeDirectoryPath = installFirst();
      installSecond();

      runScript();

      expect(readArguments(nodeDirectoryPath)[0]).toBe('hotcodepush');
    },
  );

  it('should fail naming .xcode.env when no Node is found', () => {
    expect(() => runScript()).toThrow(/\.xcode\.env/);
  });

  it("should fail naming the build setting when Xcode's script sandbox is on", () => {
    const nodeDirectoryPath = installNode('bin');

    expect(() =>
      runScript({
        ENABLE_USER_SCRIPT_SANDBOXING: 'YES',
        PATH: `${nodeDirectoryPath}:/usr/bin:/bin`,
      }),
    ).toThrow(/ENABLE_USER_SCRIPT_SANDBOXING/);
  });

  function installNode(relativePath: string): string {
    const directoryPath = join(projectPath, relativePath);
    mkdirSync(directoryPath, { recursive: true });
    writeExecutable(join(directoryPath, 'node'), '#!/bin/sh\n');
    writeExecutable(join(directoryPath, 'npx'), RECORDING_NPX);
    return directoryPath;
  }

  function installHomebrewNode(): string {
    return installNode('homebrew/bin');
  }

  function installNvmNode(): string {
    const nodeDirectoryPath = installNode('home/.nvm/versions/node/v24/bin');
    writeExecutable(
      join(homePath, '.nvm', 'nvm.sh'),
      `nvm() { PATH="${nodeDirectoryPath}:$PATH"; }\n`,
    );
    return nodeDirectoryPath;
  }

  function installFnmNode(): string {
    const nodeDirectoryPath = installNode('home/.fnm/aliases/default/bin');
    writeExecutable(
      join(homePath, '.fnm', 'fnm'),
      `#!/bin/sh\necho 'export PATH="${nodeDirectoryPath}:$PATH"'\n`,
    );
    return nodeDirectoryPath;
  }

  function installVoltaNode(): string {
    return installNode('home/.volta/bin');
  }

  function installAsdfNode(): string {
    return installNode('home/.asdf/shims');
  }

  function readArguments(nodeDirectoryPath: string): string[] {
    return readFileSync(join(nodeDirectoryPath, 'arguments'), 'utf8')
      .trimEnd()
      .split('\n');
  }

  // Xcode gives a phase of the app target these build settings and a PATH without Node.
  // HOME and the Homebrew prefix lie inside the project directory, so no version manager of this machine answers.
  function runScript(environment: Record<string, string> = {}): void {
    execFileSync('/bin/sh', [SCRIPT_PATH], {
      env: {
        CONFIGURATION_BUILD_DIR: join(projectPath, 'build'),
        DEPLOYMENT_POSTPROCESSING: 'NO',
        HOME: homePath,
        HOMEBREW_PREFIX: join(projectPath, 'homebrew'),
        INFOPLIST_PATH: join(APP_NAME, 'Info.plist'),
        PATH: '/usr/bin:/bin',
        PROJECT_DIR: xcodeProjectPath,
        TARGET_BUILD_DIR: join(projectPath, 'build'),
        UNLOCALIZED_RESOURCES_FOLDER_PATH: APP_NAME,
        ...environment,
      },
      stdio: 'pipe',
    });
  }

  function writeExecutable(filePath: string, content: string): void {
    writeFileSync(filePath, content, { mode: 0o755 });
  }

  function writeXcodeEnv(fileName: string, nodeDirectoryPath: string): void {
    writeFileSync(
      join(xcodeProjectPath, fileName),
      `export NODE_BINARY=${join(nodeDirectoryPath, 'node')}\n`,
    );
  }
});
