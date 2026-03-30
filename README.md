# vitefu nondeterministic ordering reproduction

This is a minimal reproduction for nondeterministic array ordering in `vitefu`'s
`crawlFrameworkPkgs()` output.

It uses:

- `vitefu`
- a tiny workspace package graph
- no Astro
- no LightNet

## Run

```sh
npm install
npm run repro
```

## Expected result

The script runs `crawlFrameworkPkgs()` twice against the same package graph while
only changing artificial filesystem timing.

It should print two results with:

- the same dependency members
- a different order in `ssr.external`

That shows the output order depends on async completion timing rather than the
package graph itself.
