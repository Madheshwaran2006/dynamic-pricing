import colors from 'tailwindcss/colors';

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        primary: colors.indigo,
        page: '#F6F6F7',
        line: '#E1E3E5',
        up: { bg: '#E3F1DF', fg: '#108043' },
        down: { bg: '#FBEAE5', fg: '#D82C0D' },
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
      boxShadow: { card: '0 1px 2px rgba(0,0,0,0.04)' },
    },
  },
  plugins: [],
};
