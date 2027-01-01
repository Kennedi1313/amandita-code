export const panelTheme = {
  colors: {
    brand: {
      50: "#f0f7e8",
      100: "#e4f2d5",
      200: "#cce7ad",
      300: "#a6d36c",
      400: "#81c44c",
      500: "#327449",
      600: "#1f633c",
      700: "#174b31",
      800: "#103d2b",
      900: "#082f1e",
    },
  },
  semanticTokens: {
    colors: {
      primary: "brand.500",
      secondary: "brand.800",
      accent: "brand.400",
      canvas: "gray.50",
      surface: "white",
      line: "gray.200",
      ink: "gray.800",
      muted: "gray.600",
    },
  },
  fonts: {
    heading: "Inter, ui-sans-serif, system-ui, sans-serif",
    body: "Inter, ui-sans-serif, system-ui, sans-serif",
  },
  fontSizes: {
    xs: "0.75rem",
    sm: "0.875rem",
    md: "1rem",
    xl: "1.25rem",
    "2xl": "1.5rem",
    "3xl": "2rem",
  },
  radii: { md: "0.5rem", lg: "0.75rem", xl: "1rem" },
  styles: {
    global: {
      body: { bg: "canvas", color: "ink" },
      "::selection": { bg: "brand.100" },
    },
  },
  components: {
    Button: {
      baseStyle: {
        borderRadius: "lg",
        fontWeight: "semibold",
        transition: "background-color 160ms ease, border-color 160ms ease",
      },
      defaultProps: { colorScheme: "brand" },
    },
    Input: {
      defaultProps: { focusBorderColor: "primary" },
    },
    Select: {
      defaultProps: { focusBorderColor: "primary" },
    },
  },
};
