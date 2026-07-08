# Premium Futuristic Portfolio — Dennis Ochieng

A premium, recruiter-impressing personal portfolio built with **HTML5 + CSS3 + Vanilla JavaScript**.

## Tech
- **HTML5 / CSS3 / Vanilla JS**
- Animations: **GSAP**
- Smooth scrolling: **Lenis**
- 3D background: **Three.js**
- Icons: **Font Awesome**

## Folder structure
The project uses exactly this structure:

```
portfolio/
  index.html
  style.css
  script.js
  assets/
    images/
    videos/
    fonts/
```

## Setup
1. Place your images into:
   - `portfolio/assets/images/`

2. Update GitHub username (optional):
   - Open `portfolio/script.js`
   - Set `CONFIG.GITHUB_USERNAME` to your GitHub handle.

## Assets
This project references these images (replace with your own):
- `assets/images/profile.jpg`
- `assets/images/project-1.jpg` … `assets/images/project-6.jpg`
- `assets/images/avatar-1.jpg` … `assets/images/avatar-3.jpg`
- `assets/images/github-avatar-placeholder.png`

Also provide:
- `assets/images/favicon.ico`
- `assets/images/apple-touch-icon.png`

## Customization guide
### Hero / Typing roles
Edit roles in `portfolio/script.js`:
- `CONFIG.TYPING_ROLES`

### Colors
Edit CSS variables in `portfolio/style.css`:
- `--bg`, `--primary`, `--accent`, `--accent2`, etc.

### Projects
Projects are defined in markup inside `portfolio/index.html` under `#projectGrid`.
Filtering works via `data-tags`.

### Contact form
The form validates client-side and submits in **demo mode** by storing the payload locally.
To wire to a real backend endpoint:
- Replace the `localStorage.setItem(...)` part in `portfolio/script.js` with a `fetch()` call.

## Performance notes
- Uses `IntersectionObserver` for scroll reveal.
- Uses GPU-friendly transforms for hover and tilt.
- Three.js disables when `prefers-reduced-motion` is enabled.

## Deployment
### GitHub Pages
1. Push the repository.
2. In GitHub: Settings → Pages → Deploy from branch.
3. If using a `/portfolio` subfolder, configure the build/publish directory accordingly.

### Netlify
1. Drag & drop the `portfolio/` folder or link the repo.
2. Set the publish directory to `portfolio/`.

### Vercel
1. Import as a static site.
2. Set the root directory to `portfolio/`.

## SEO / Social
- Includes Open Graph + Twitter cards
- Includes JSON-LD structured data for a Person

## robots.txt guidance
Static deployments typically require a `robots.txt` at the root. If you deploy to a platform that supports it, add:

```
User-agent: *
Allow: /
Sitemap: /sitemap.xml
```

(Generated sitemap is optional for this static project.)

## Browser support
Modern browsers with WebGL and ES module support for external libs.

## License
Use freely for your portfolio project.

