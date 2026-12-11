import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // NagarLens AI Design System
        background: '#F5F5F0',        // Warm paper base
        surface: '#FFFFFF',           // Pure white for cards
        border: '#E8E8E0',            // Subtle divider lines
        text: '#1A1A18',              // Near-black primary text
        textMuted: '#6B6B63',         // Medium-gray secondary text
        accentLime: '#B7D96A',        // High-visibility lime accent
        accentLimeHover: '#A3C45A',   // Darker lime for hover
        accentLimeLight: '#E8F4C8',   // Light lime for backgrounds
        forestGreen: '#245C48',       // Primary brand green
        forestGreenHover: '#1E4D3D',  // Darker green for hover
        forestGreenLight: '#E8F2ED',  // Light green for backgrounds
        danger: '#C0392B',            // Error/danger red
        dangerHover: '#A93226',       // Darker red for hover
        dangerLight: '#FADBD8',       // Light red for backgrounds
        warning: '#F39C12',           // Warning amber
        warningHover: '#E67E22',      // Darker amber for hover
        warningLight: '#FEF9E7',      // Light amber for backgrounds
        info: '#2980B9',              // Info blue
        infoHover: '#2471A3',         // Darker blue for hover
        infoLight: '#D6EAF8',         // Light blue for backgrounds
      },
      fontFamily: {
        heading: ['Manrope', 'system-ui', 'sans-serif'],
        body: ['DM Sans', 'system-ui', 'sans-serif'],
        mono: ['IBM Plex Mono', 'monospace'],
      },
      fontSize: {
        'display-xl': ['clamp(2.5rem, 5vw, 4rem)', { lineHeight: '1.1', letterSpacing: '-0.02em' }],
        'display-lg': ['clamp(2rem, 4vw, 3rem)', { lineHeight: '1.15', letterSpacing: '-0.01em' }],
        'display-md': ['clamp(1.5rem, 3vw, 2.25rem)', { lineHeight: '1.2', letterSpacing: '-0.01em' }],
        'heading-lg': ['clamp(1.25rem, 2.5vw, 1.75rem)', { lineHeight: '1.3' }],
        'heading-md': ['clamp(1.125rem, 2vw, 1.375rem)', { lineHeight: '1.35' }],
        'heading-sm': ['clamp(1rem, 1.5vw, 1.125rem)', { lineHeight: '1.4' }],
        'body-lg': ['1.125rem', { lineHeight: '1.6' }],
        'body': ['1rem', { lineHeight: '1.6' }],
        'body-sm': ['0.875rem', { lineHeight: '1.5' }],
        'caption': ['0.75rem', { lineHeight: '1.5' }],
        'mono': ['0.875rem', { lineHeight: '1.6' }],
      },
      spacing: {
        '4xs': '0.125rem',   // 2px
        '3xs': '0.25rem',    // 4px
        '2xs': '0.375rem',   // 6px
        'xs': '0.5rem',      // 8px
        'sm': '0.75rem',     // 12px
        'md': '1rem',        // 16px
        'lg': '1.5rem',      // 24px
        'xl': '2rem',        // 32px
        '2xl': '3rem',       // 48px
        '3xl': '4rem',       // 64px
        '4xl': '6rem',       // 96px
      },
      borderRadius: {
        'radius-sm': '0.25rem',    // 4px
        'radius-md': '0.5rem',     // 8px
        'radius-lg': '0.75rem',    // 12px
        'radius-xl': '1rem',       // 16px
        'radius-2xl': '1.5rem',    // 24px
        'radius-full': '9999px',
      },
      boxShadow: {
        'sm': '0 1px 2px 0 rgb(0 0 0 / 0.05)',
        'md': '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
        'lg': '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
        'xl': '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
        'elevation-1': '0 1px 3px 0 rgb(0 0 0 / 0.08), 0 1px 2px -1px rgb(0 0 0 / 0.08)',
        'elevation-2': '0 4px 6px -1px rgb(0 0 0 / 0.08), 0 2px 4px -2px rgb(0 0 0 / 0.08)',
        'elevation-3': '0 10px 15px -3px rgb(0 0 0 / 0.08), 0 4px 6px -4px rgb(0 0 0 / 0.08)',
        'elevation-4': '0 20px 25px -5px rgb(0 0 0 / 0.08), 0 8px 10px -6px rgb(0 0 0 / 0.08)',
      },
      transitionDuration: {
        'fast': '150ms',
        'normal': '250ms',
        'slow': '350ms',
      },
      transitionTimingFunction: {
        'out-expo': 'cubic-bezier(0.16, 1, 0.3, 1)',
        'in-out-expo': 'cubic-bezier(0.87, 0, 0.13, 1)',
      },
      zIndex: {
        'dropdown': '100',
        'sticky': '200',
        'fixed': '300',
        'modal-backdrop': '400',
        'modal': '500',
        'modal-lg': '550',
        'popover': '600',
        'tooltip': '700',
        'toast': '800',
      },
    },
  },
  plugins: [],
};

export default config;