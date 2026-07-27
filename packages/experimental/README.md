# Experimental features

This package contains **source assets only**. The companion extension can copy
the stylesheet URI and can configure an explicitly approved third-party loader,
but does not itself patch VS Code, inject JavaScript, alter
checksums, request administrator rights, or hide the unsupported-installation
warning.

The separation is intentional:

- the Marketplace-safe extension works with the official API;
- injectors are optional user-installed infrastructure;
- every collection owns its experimental stylesheet;
- selectors and compatibility data can evolve without contaminating supported
  runtime code;
- uninstalling the theme extension cannot strand a silently patched workbench.

See `docs/EXPERIMENTAL.md` before loading the stylesheet.
