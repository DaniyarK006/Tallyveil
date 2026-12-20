# Tallyveil product artwork

The gold medallion is an original T/V relief on a milled 3D disc. It is a product symbol, not a ZEC coin or a new cryptocurrency.

The ready-to-use WebP assets are already included under `assets/`. Blender is not needed to run or build the app. To regenerate the 60-frame, 432×432 transparent master from geometry:

```sh
blender -b -P artwork/render-medallion.py
```

Requires Blender 4.3 with EEVEE. The optional `TALLYVEIL_RENDER_DIR` environment variable changes the output folder. The master includes a Blender scene and numbered PNG frames. Each frame represents 40 ms at 25 fps; the animation loops without a duplicated endpoint.
