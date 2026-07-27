# Collections

Every collection is a self-contained design contract. A collection may provide
palette tokens, color themes, file/product icon mappings, images, sounds,
textures, overlays, decorations, motion rules, and its own configuration.

The canonical source of truth is `collections/<id>/collection.json`. Build
scripts may consume that manifest, but runtime code must not hard-code asset
paths belonging to another collection.
