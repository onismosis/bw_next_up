# Frontend Style Guide (Builders Brand)

---

## 1. Typography

Add the Google Fonts to `index.html` or CSS:

```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link
  href="https://fonts.googleapis.com/css2?family=Anton&family=League+Spartan:wght@600;700;800&family=Montserrat:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400&family=Playfair+Display:ital,wght@0,600;0,700;1,400;1,600&family=Playpen+Sans:wght@400;600&display=swap"
  rel="stylesheet"
/>
```

| Role                            | Font Family                    | Tailwind Class                                    | Recommended Weights                            |
| :------------------------------ | :----------------------------- | :------------------------------------------------ | :--------------------------------------------- |
| **Title / Hero (Impact)**       | `'Anton', sans-serif`          | `font-anton tracking-wide uppercase`              | `400`                                          |
| **Title / Editorial**           | `'Playfair Display', serif`    | `font-playfair font-bold`                         | `600`, `700`                                   |
| **Title / Modern Display**      | `'League Spartan', sans-serif` | `font-spartan font-bold tracking-tight uppercase` | `700`, `800`                                   |
| **Subtitle / Elegant Accent**   | `'Playfair Display', serif`    | `font-playfair italic`                            | `400i`, `600i`                                 |
| **Subtitle / Casual & Playful** | `'Playpen Sans', cursive`      | `font-playpen`                                    | `400`, `600`                                   |
| **Body & UI Elements**          | `'Montserrat', sans-serif`     | `font-sans`                                       | `300` (light), `400` (regular), `500` (medium) |

---

## 2. Color Palettes

### A. Core Brand: Green Shades

#### Warm Shade Group (Forest & Lime)

- **Dark Forest**: `#112117`
- **Deep Olive**: `#27422B`
- **Olive Leaf**: `#4B6538`
- **Lime Accent**: `#D2E637`
- **Cream Tint**: `#F0F3D3`

#### Cool Shade Group (Deep Pine & Teal / Mint)

- **Midnight Pine**: `#0A1C1C`
- **Pine Green**: `#0D4E47`
- **Seafoam Teal**: `#36B89E`
- **Bright Mint**: `#04E987`
- **Pure White**: `#FFFFFF`

---

### B. Secondary: Burgundy Shades

#### Burgundy Group A (Classic Wine & Slate)

- **Deep Burgundy**: `#651A27`
- **Dark Slate Teal**: `#1A3B39`
- **Light Ash**: `#E3E3E3`
- **Sage Grey**: `#7C9595`
- **Muted Peach**: `#F6DCCE`

#### Burgundy Group B (Rich Maroon & Earth Olive)

- **Maroon**: `#691D24`
- **Espresso Black**: `#1F1416`
- **Muted Olive**: `#5E6437`
- **Golden Moss**: `#877C54`
- **Pale Sand**: `#F5EFDB`

---

### C. Complementary Accent Palette

- **Deep Hunter**: `#13381B`
- **Forest Green**: `#1D4A27`
- **Dark Ochre**: `#8C5913`
- **Warm Gold**: `#E59819`
- **Warm Cream**: `#F1EED2`

---

## 3. Spacing, Sizing & Radii

Standard 4px base-8 scale:

| Token      | Size   | Utility        | Use Case                             |
| :--------- | :----- | :------------- | :----------------------------------- |
| `space-1`  | `4px`  | `p-1`, `gap-1` | Compact badges, icon-label spacing   |
| `space-2`  | `8px`  | `p-2`, `gap-2` | Button inner padding, tight lists    |
| `space-3`  | `12px` | `p-3`, `gap-3` | Form input vertical padding          |
| `space-4`  | `16px` | `p-4`, `gap-4` | Default card padding, layout gaps    |
| `space-6`  | `24px` | `p-6`, `gap-6` | Modal gutters, card interior layouts |
| `space-8`  | `32px` | `p-8`, `gap-8` | Section padding on mobile            |
| `space-12` | `48px` | `py-12`        | Large content sections               |
| `space-16` | `64px` | `py-16`        | Landing sections & hero blocks       |

### Border Radii

- `rounded-lg` (`8px`) for buttons, inputs
- `rounded-2xl` (`16px`) for cards, surfaces
- `rounded-full` for chips, avatars, pill buttons

---

## 4. Tailwind CSS v4 Configuration (`@theme`)

Add to `src/index.css`:

```css
@theme {
  /* Fonts */
  --font-sans: 'Montserrat', sans-serif;
  --font-anton: 'Anton', sans-serif;
  --font-playfair: 'Playfair Display', serif;
  --font-spartan: 'League Spartan', sans-serif;
  --font-playpen: 'Playpen Sans', cursive;

  /* Brand Warm Greens */
  --color-warm-green-950: #112117;
  --color-warm-green-800: #27422b;
  --color-warm-green-600: #4b6538;
  --color-warm-green-lime: #d2e637;
  --color-warm-green-cream: #f0f3d3;

  /* Brand Cool Greens & Teals */
  --color-cool-pine-950: #0a1c1c;
  --color-cool-pine-800: #0d4e47;
  --color-cool-teal: #36b89e;
  --color-cool-mint: #04e987;

  /* Burgundy & Complementary */
  --color-burgundy-900: #651a27;
  --color-burgundy-maroon: #691d24;
  --color-accent-ochre: #8c5913;
  --color-accent-gold: #e59819;
  --color-accent-sand: #f5efdb;
}
```
