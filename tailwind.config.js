/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        background: '#09090b',
        card: '#111114',
        muted: '#1c1c21',
        'muted-foreground': '#a1a1aa',
        border: '#27272a',
        foreground: '#fafafa',
        primary: '#f59e0b',
        'primary-foreground': '#09090b',
        destructive: '#ef4444',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
