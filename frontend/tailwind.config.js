export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#FAFAF7",
        panel: "#FFFFFF",
        side: "#F3F2EE",
        line: "#E4E2DC",
        "line-strong": "#D3D0C8",
        ink: "#1A1A1A",
        muted: "#5F5E59",
        faint: "#8E8C84",
        accent: { DEFAULT: "#1F4D3A", hover: "#173B2C", soft: "#E7EFEA" },
        danger: { DEFAULT: "#B42318", soft: "#FDF2F1", line: "#F4C7C3" },
        amber: { text: "#8A5300" },
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', "system-ui", "sans-serif"],
        serif: ["Newsreader", "Georgia", "serif"],
        mono: ['"IBM Plex Mono"', "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
