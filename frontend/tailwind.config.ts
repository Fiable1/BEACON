import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx,mdx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        navy: '#081220',
        ink: '#081220',
        blue: '#2563EB',
        green: '#82E65A',
        'green-dark': '#2F8F14',
        soft: '#F7F9FC',
        slate: '#64748B',
        line: '#E4EAF3',
      },
      fontFamily: {
        display: ['var(--font-syne)', 'Poppins', 'system-ui', 'sans-serif'],
        heading: ['var(--font-poppins)', 'system-ui', 'sans-serif'],
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        body: ['var(--font-open-sans)', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 20px 40px rgba(8, 18, 32, 0.08)',
        lift: '0 30px 60px rgba(8, 18, 32, 0.14)',
        float: '0 12px 30px rgba(8, 18, 32, 0.16)',
      },
      borderRadius: {
        card: '18px',
        panel: '22px',
      },
      keyframes: {
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(20px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        pulseRing: {
          '0%, 100%': { boxShadow: '0 12px 30px rgba(8,18,32,.16)' },
          '50%': { boxShadow: '0 0 0 10px rgba(37,99,235,.13), 0 12px 30px rgba(8,18,32,.16)' },
        },
      },
      animation: {
        'fade-up': 'fade-up .6s cubic-bezier(.2,.8,.2,1) both',
        float: 'float 6s ease-in-out infinite',
        'pulse-ring': 'pulseRing 2.8s 3s infinite',
      },
    },
  },
  plugins: [],
};

export default config;
