/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        royal: '#240b4c',
        royalLight: '#3a1275',
        gold: '#e5b842',
        goldLight: '#f7d774',
      },
    },
  },
  plugins: [],
};
