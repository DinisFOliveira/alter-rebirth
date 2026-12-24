const fs = require('fs');
const { IOSConfig } = require('expo/config-plugins');

/**
 * Puts the actions for the Shortcuts app in the app's own target: iOS doesn't find them inside a static pod, which is
 * what everything in ./ios becomes. @bacons/apple-targets could share the file too, but only with the watch app as well.
 */
module.exports = (config) =>
  IOSConfig.XcodeProjectFile.withBuildSourceFile(config, {
    filePath: 'AlterIntents.swift',
    contents: fs.readFileSync(require.resolve('./app/AlterIntents.swift'), 'utf8'),
    overwrite: true,
  });
