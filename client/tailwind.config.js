/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        aero: {
          bg: '#081321',
          panel: '#101f30',
          border: '#203348',
          green: '#19c38a',
          blue: '#42a5f5'
        }
      },
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui'] }
    }
  },
  plugins: []
};
