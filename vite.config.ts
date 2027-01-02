import { defineConfig } from "vite";
import type { Plugin } from "vite";

/**
 * Puts the script and styles inside the page. One small download is the quickest and most reliable
 * way to load on a poor connection.
 */
function putEverythingInOnePage(): Plugin {
  return {
    name: "put-everything-in-one-page",
    enforce: "post",
    generateBundle(_, files) {
      const page = files["index.html"];
      if (page?.type !== "asset") {
        return;
      }
      let html = String(page.source);
      for (const [fileName, file] of Object.entries(files)) {
        if (file.type === "chunk") {
          const scriptLink = new RegExp(
            `<script[^>]*${fileName}[^>]*></script>`,
          );
          const code = file.code.replaceAll("</script", "<\\/script");
          html = html.replace(
            scriptLink,
            () => `<script type="module">${code}</script>`,
          );
          delete files[fileName];
        } else if (fileName.endsWith(".css")) {
          const styleLink = new RegExp(`<link[^>]*${fileName}[^>]*>`);
          html = html.replace(styleLink, () => `<style>${file.source}</style>`);
          delete files[fileName];
        }
      }
      page.source = html;
    },
  };
}

export default defineConfig({
  // Relative addresses let the site work from any folder, such as on GitHub Pages.
  base: "./",
  plugins: [putEverythingInOnePage()],
  build: {
    target: ["chrome92", "firefox90", "safari15.4"],
    modulePreload: false,
    // The script ends up inside the page, so the files it asks for have to be in the same folder as the page.
    assetsDir: "",
  },
});
