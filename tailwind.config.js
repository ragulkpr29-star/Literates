/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        forest: '#173D32',
        pine: '#285747',
        copper: '#BD805B',
        'copper-dark': '#8F5636',
        'copper-light': '#DDB092',
        ivory: '#FAF8F2',
        sand: '#EDE4D5',
        'sand-soft': '#F5EFE4',
        charcoal: '#252A26',
      },
      fontFamily: {
        display: ['Literata', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        editorial: '0 12px 32px -12px rgba(23, 61, 50, 0.10)',
        card: '0 6px 20px -8px rgba(23, 61, 50, 0.08)',
        'card-hover': '0 18px 40px -16px rgba(23, 61, 50, 0.16)',
      },
      borderRadius: {
        brand: '0.5rem',
        lg: '0.25rem',
        xl: '0.375rem',
        '2xl': '0.5rem',
        '3xl': '0.625rem',
      },
    },
  },
  plugins: [],
};
