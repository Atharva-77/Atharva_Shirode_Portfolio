# 3D portfolio

A drivable night-time island built with React Three Fiber, Drei and Tailwind CSS.

```
npm install
npm run dev      # local development
npm run build    # type-check and build to dist/
npm run preview  # serve the build
```

## Updating your details

Everything personal is in `src/data/profile.json`: name, role, links, jobs, education, projects and skills.

- **Resume PDF:** replace `public/Atharva_Shirode_Resume.pdf`, or change `resume.file` if the name differs.
- **Projects:** the arcade shows the first four. `icon` can be `network`, `shop`, `globe`, `neural` or `crystal`. `live`, `paper` and `highlight` are optional.
- **Jobs:** the tower shows the first four, newest at the top. The resume window lists all of them.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrows | Fly the drone (on-screen stick on touch devices) |
| Space / C | Climb / descend (arrow buttons on touch devices) |
| Drag, scroll | Look around, zoom |
| 1–4 | Open a project or job while in that zone |
| E | Open the resume at the terminal |
| F | Fireworks (works during the tour too) |
| G (hold) | Shoot forward from the drone (or hold the Shoot button) |
| T | Start or stop the tour (28 seconds; set `TOUR_SECONDS` in `src/world/tour.ts`) |
| Esc | Close or exit |

To record a promo video, open `/?tour`: the tour starts as soon as the scene has loaded, and the exit button hides while the mouse is still.

## Day and night

The sky follows the visitor's local clock: sunrise around 6:00, sunset around 18:00. To hold a time, add it to the URL, e.g. `/?time=13` or `/?tour&time=18:20`. Colours are in `src/world/daylight.ts`.

## Notes

- Zone positions, camera angles and paths are in `src/world/layout.ts`; tour keyframes are in `src/world/tour.ts`.
- `three` is pinned to 0.182. Later releases deprecate `Clock`, which React Three Fiber still uses, and log a console warning.
- No models, fonts or images load from other servers.
