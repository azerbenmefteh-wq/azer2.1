/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          blue: '#3D76F7',
          'blue-light': '#98B8FF',
          pink: '#F24C9E',
          rose: '#D986CE',
          navy: '#0B1342',
          violet: '#441B77',
        },
      },
    },
  },
  plugins: [],
};
