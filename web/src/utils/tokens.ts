/** STANDARD-UI 设计 Token（与 CSS 变量对齐；Home 等 JS 绘图场景使用） */

export const SF_DISPLAY =
    '"SF Pro Display", -apple-system, BlinkMacSystemFont, "Helvetica Neue", Helvetica, Arial, sans-serif';
export const SF_TEXT =
    '"SF Pro Text", -apple-system, BlinkMacSystemFont, "Helvetica Neue", Helvetica, Arial, sans-serif';
export const SF_MONO = '"SF Mono", Menlo, monospace';

export interface DesignTokens {
    bg: string;
    card: string;
    /** Dark 表面阶梯 L1–L4；Light 等同 card，嵌套块仍可用浅填充 */
    surface1: string;
    surface2: string;
    surface3: string;
    surface4: string;
    fg: string;
    fg2: string;
    fg3: string;
    fg4: string;
    accent: string;
    accentFg: string;
    error: string;
    navBg: string;
    inputBg: string;
    inputBorder: string;
    divider: string;
    shadow: string;
    badgeBg: string;
    iconContainerBg: string;
    completedStepBg: string;
    errorBg: string;
    errorBorder: string;
    hoverIcon: string;
    /** 图谱 Pareto 线/标注：主题对照，避免暗色下黑线不可见 */
    pareto: string;
    isDark: boolean;
}

export function getTokens(isDark: boolean): DesignTokens {
    return isDark
        ? {
              bg: "#000000",
              card: "#1c1c1e",
              surface1: "#272729",
              surface2: "#262628",
              surface3: "#28282a",
              surface4: "#2a2a2d",
              fg: "#ffffff",
              fg2: "rgba(255,255,255,0.8)",
              fg3: "rgba(255,255,255,0.48)",
              fg4: "rgba(255,255,255,0.25)",
              accent: "#ffffff",
              accentFg: "#000000",
              error: "#dc2626",
              navBg: "rgba(0,0,0,0.72)",
              inputBg: "rgba(255,255,255,0.05)",
              inputBorder: "rgba(255,255,255,0.12)",
              divider: "rgba(255,255,255,0.08)",
              shadow: "rgba(0,0,0,0.22) 3px 5px 30px 0px",
              badgeBg: "rgba(255,255,255,0.10)",
              iconContainerBg: "transparent",
              completedStepBg: "rgba(255,255,255,0.12)",
              errorBg: "rgba(255,59,48,0.10)",
              errorBorder: "rgba(255,59,48,0.20)",
              hoverIcon: "rgba(255,255,255,0.08)",
              pareto: "#f5f5f7",
              isDark: true,
          }
        : {
              bg: "#f5f5f7",
              card: "#ffffff",
              surface1: "#ffffff",
              surface2: "#ffffff",
              surface3: "#fbfbfd",
              surface4: "#f7f7f9",
              fg: "#1d1d1f",
              fg2: "rgba(0,0,0,0.8)",
              fg3: "rgba(0,0,0,0.48)",
              fg4: "rgba(0,0,0,0.25)",
              accent: "#000000",
              accentFg: "#ffffff",
              error: "#dc2626",
              navBg: "rgba(255,255,255,0.72)",
              inputBg: "rgba(0,0,0,0.03)",
              inputBorder: "rgba(0,0,0,0.1)",
              divider: "rgba(0,0,0,0.06)",
              shadow: "rgba(0,0,0,0.22) 3px 5px 30px 0px",
              badgeBg: "rgba(0,0,0,0.06)",
              iconContainerBg: "transparent",
              completedStepBg: "rgba(0,0,0,0.08)",
              errorBg: "rgba(255,59,48,0.05)",
              errorBorder: "rgba(255,59,48,0.15)",
              hoverIcon: "rgba(0,0,0,0.05)",
              pareto: "#1a1208",
              isDark: false,
          };
}
