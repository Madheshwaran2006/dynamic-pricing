import colors from 'tailwindcss/colors';

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Deep, muted indigo: the one accent colour.
        primary: { ...colors.indigo, 600: '#33418F', 700: '#28336F' },
        page: '#F6F6F7',
        line: '#E1E3E5',
        up: { bg: '#E3F1DF', fg: '#108043' },
        down: { bg: '#FBEAE5', fg: '#D82C0D' },
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
      boxShadow: { card: '0 1px 2px rgba(0,0,0,0.04)' },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
      },
      animation: { float: 'float 3s ease-in-out infinite' },
    },
  },
  plugins: [],
};
