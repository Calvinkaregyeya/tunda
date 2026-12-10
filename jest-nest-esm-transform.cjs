// NestJS 12 ships its packages as ES modules, which Jest (CommonJS) can't load.
// This transpiles just those files to CommonJS for the test run. The app itself
// doesn't need it: Node 22 loads the ES modules directly.
const ts = require('typescript');

module.exports = {
  process(src, filename) {
    const { outputText } = ts.transpileModule(src, {
      fileName: filename,
      compilerOptions: {
        allowJs: true,
        esModuleInterop: true,
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    });
    const code = outputText
      .replace(/import\.meta\.url/g, '__filename')
      .replace(/const require = /g, 'var __nestRequire = ');
    return { code };
  },
};
