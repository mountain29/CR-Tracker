tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      colors: {
        surface: {
          dark: '#09090b',
          cardDark: '#121215',
          subtleDark: '#18181b',
          light: '#fafafa',
          cardLight: '#ffffff',
          subtleLight: '#f4f4f5',
        }
      }
    }
  }
};
