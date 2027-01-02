// Tailwind is used only by the command briefing (src/web/briefing); the game screens keep styles.css.
import autoprefixer from "autoprefixer";
import tailwindcss from "tailwindcss";

/**
 * The title font (src/web/fonts.css, designer 2027-01-02) for every rule that sets capitals or a weight of 700 and
 * more, unless it names a font itself. So new labels and buttons get it without anyone having to think of it.
 */
const titleFont = () => ({
  postcssPlugin: "a5-title-font",
  OnceExit(root) {
    root.walkRules((rule) => {
      if (rule.parent?.type === "atrule" && /keyframes$/.test(rule.parent.name)) return;
      let title = false;
      let own = false;
      rule.each((d) => {
        if (d.type !== "decl") return;
        if (d.prop === "text-transform" && d.value === "uppercase") title = true;
        if (d.prop === "font-weight" && Number(d.value) >= 700) title = true;
        if (d.prop === "font-family" || (d.prop === "font" && d.value !== "inherit")) own = true;
      });
      if (title && !own) rule.append({ prop: "font-family", value: "var(--font-title)" });
    });
  },
});
titleFont.postcss = true;

export default { plugins: [tailwindcss(), titleFont(), autoprefixer()] };
