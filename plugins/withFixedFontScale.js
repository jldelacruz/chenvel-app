// Config plugin: the app ignores the phone's font size and "bold text" settings (Android), so text
// is always drawn at the sizes and weights the app sets. The app's own fonts (src/theme) already
// ignore the phone's font style.
//
// It overrides the font scale (and the bold-text weight adjustment) of the app's and the
// activity's Context with an otherwise empty Configuration, so every other setting (orientation,
// screen size, language...) still follows the phone. Applied on `npx expo prebuild`.
const { withMainActivity, withMainApplication } = require('expo/config-plugins');

const MARKER = '// withFixedFontScale';

// Shared helper, added once at the end of MainActivity.kt (same package as MainApplication).
const HELPER = `
${MARKER}: the phone's font size and bold-text settings don't change the app's text.
internal fun fixedFontScaleContext(base: Context): Context {
  val override = Configuration() // Empty: only the fields set below are overridden.
  override.fontScale = 1f
  if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) override.fontWeightAdjustment = 0
  return base.createConfigurationContext(override)
}
`;

const ATTACH = `
  ${MARKER}
  override fun attachBaseContext(base: Context) {
    super.attachBaseContext(fixedFontScaleContext(base))
  }

`;

/** Adds `import x` after the package line unless it's already there. */
function addImports(src, imports) {
  const missing = imports.filter((name) => !new RegExp(`^import ${name.replace(/\./g, '\\.')}$`, 'm').test(src));
  if (!missing.length) return src;
  return src.replace(/^(package .+\n)/m, `$1\n${missing.map((name) => `import ${name}`).join('\n')}\n`);
}

/** Puts ATTACH right after the class's opening line. */
function addAttach(src, classPattern) {
  const match = src.match(classPattern);
  if (!match) throw new Error(`withFixedFontScale: couldn't find ${classPattern} to patch`);
  const at = match.index + match[0].length;
  return src.slice(0, at) + ATTACH + src.slice(at);
}

function requireKotlin(mod, file) {
  if (mod.language !== 'kt') throw new Error(`withFixedFontScale: ${file} is ${mod.language}, expected Kotlin`);
}

module.exports = function withFixedFontScale(config) {
  config = withMainActivity(config, (cfg) => {
    requireKotlin(cfg.modResults, 'MainActivity');
    let src = cfg.modResults.contents;
    if (!src.includes(MARKER)) {
      src = addImports(src, ['android.content.Context', 'android.content.res.Configuration', 'android.os.Build']);
      src = addAttach(src, /class MainActivity\s*:\s*ReactActivity\(\)\s*\{\n/);
      src = `${src.trimEnd()}\n${HELPER}`;
    }
    cfg.modResults.contents = src;
    return cfg;
  });

  config = withMainApplication(config, (cfg) => {
    requireKotlin(cfg.modResults, 'MainApplication');
    let src = cfg.modResults.contents;
    if (!src.includes(MARKER)) {
      src = addImports(src, ['android.content.Context']);
      src = addAttach(src, /class MainApplication\s*:[^{]*\{\n/);
    }
    cfg.modResults.contents = src;
    return cfg;
  });

  return config;
};
