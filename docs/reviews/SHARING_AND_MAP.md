# Sharing preview and map selection

Implemented for owner review; not deployed.

- Four static 1200x630 PNG sharing cards use the existing logo and theme. Public page Open Graph and large Twitter/X cards reference the matching interface language with absolute HTTPS URLs, image dimensions and alternative text. Imported data is unchanged.
- The image is generated offline with scripts/generate-social-images.mjs using Sharp already installed with Next.js. No runtime generation or extra provider calls. Version the image filenames when updating artwork because sharing platforms cache cards.
- Selected municipality boundaries render last, with a background halo and a contrasting non-scaling outline. Pointer events pass through to underlying municipalities; data fills and legends are preserved. National totals have no municipality outline.

Verification: TypeScript and lint pass; existing unit suite passes. Social-crawler HTML checks find the correct localized image and large-card metadata for all four languages. Local browser checks selected Tampere and Helsinki through the searchable selector and verified matching summary/overlay codes and topmost rendering. Light and dark visual checks passed. Real external messaging-platform cache refresh is not verified before deployment.
