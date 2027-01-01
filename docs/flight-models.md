# MINI RC Flight — model authoring pipeline

The hero is a scroll-driven seven-SKU showcase. The GLB loader is backward-compatible with the procedural geometry and its Canvas renderer; no model is claimed to be a manufacturer's CAD.

## Asset references

The reference images and SKUs are in `public/models/rc-flight/manifest.json`. Use the product photos themselves, not backgrounds, logos, advertising text, or unrelated products in the source image. If several views exist in the public catalogue, use those views together. Generated models must be inspected for geometry and proportions before they replace a slot.

## Meshy / Tripo -> Blender -> GLB

1. Generate one model per product, using its catalogue image(s). Use a clean backdrop and crop to the product. Confirm the preview matches the SKU before exporting. Do not assume generated internal parts establish electrical or mechanical compatibility.
2. For PH254, separate fuselage, left/right wings, horizontal tail halves, canopy, fin, and landing gear using Blender. If an AI mesh cannot be split cleanly, retain the existing fallback slots until they can be modeled individually.
3. For accessories, remove background geometry, correct the orientation, retain the main product geometry and texture, and export a separate GLB for each. Target a compressed, self-contained GLB; normally 1–3 MB per accessory and 5 MB for the whole aircraft, avoiding excessive texture sizes.
4. Put the GLBs in `public/models/rc-flight/` and populate the manifest's `assets` only for files that exist and have been verified. The exact slot names are listed in the manifest. A model is auto-centered, oriented and fitted to the existing slot bounding box. Optional `rotation` is XYZ radians; `scale` multiplies fitted size; `position` is an XYZ correction in scene units.

Example mapping (filename is illustrative, not yet created):

```json
{
  "assets": {
    "motor": {
      "path": "/models/rc-flight/X4130.glb",
      "rotation": [0, 0, 0],
      "scale": 1,
      "position": [0, 0, 0]
    }
  }
}
```

The renderer retains the procedural mesh per missing/invalid slot, or when WebGL is unavailable. The shop's catalogue data and product details remain authoritative for current availability and price. Do not replace source model files without approval and re-run the browser and model tests before deployment.
