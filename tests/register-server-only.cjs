// Test-only stub allowing `tsx` to import Next.js server modules containing `import "server-only"`.
/* eslint-disable @typescript-eslint/no-require-imports */
const Module = require("node:module");
const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === "server-only") {
    return {};
  }
  return origLoad.call(this, request, parent, isMain);
};
