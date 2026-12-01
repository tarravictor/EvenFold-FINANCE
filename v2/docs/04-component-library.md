# Component library

The component library is code, not a picture of code. It lives in `src/components/ui/` and every component, variant and state renders live at **`/design`** in both themes (toggle at the top right).

The table of components, variants and accessibility behaviour is in [02-design-system.md › Components](./02-design-system.md#components).

![Design system page](./screenshots/20-design-system.png)

## Usage rules
- **One primary button per view.** It's the only mint fill on the screen.
- **Icons come only from `<Icon name="…" />`.** Never paste an SVG; add it to `src/icons/svg/` and run `npm run icons`.
- **Amounts always use `formatPHP()`** and the `.tnum` class.
- **Every list needs three states:** loading (`Skeleton` in `LoadingBlock`), empty (`EmptyState` with an action), error (`ErrorState` with retry).
- **Writes go through `mutate()`** with an optimistic update and a toast, so the UI never waits on the network to respond to a tap.
